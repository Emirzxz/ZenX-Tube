import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * API route tests. Upstream network calls are mocked via global fetch so the
 * routes are exercised end-to-end (parsing, caching, fallbacks) without
 * touching YouTube.
 */

const makeRequest = (url: string) => new NextRequest(new URL(url, 'http://localhost'));

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GET /api/youtube/suggest', () => {
  it('returns an empty list for a blank query without calling upstream', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await import('@/app/api/youtube/suggest/route');

    const res = await GET(makeRequest('/api/youtube/suggest?q='));
    expect(await res.json()).toEqual({ suggestions: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('parses Google suggestion payloads and caps at 8 items', async () => {
    const many = Array.from({ length: 12 }, (_, i) => `suggestion ${i}`);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(['query', many]))
    );
    const { GET } = await import('@/app/api/youtube/suggest/route');

    const res = await GET(makeRequest('/api/youtube/suggest?q=react'));
    const data = await res.json();
    expect(data.suggestions).toHaveLength(8);
    expect(data.suggestions[0]).toBe('suggestion 0');
  });

  it('returns an empty list when upstream fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const { GET } = await import('@/app/api/youtube/suggest/route');

    const res = await GET(makeRequest('/api/youtube/suggest?q=fail'));
    expect(await res.json()).toEqual({ suggestions: [] });
  });
});

describe('GET /api/youtube/search', () => {
  it('returns an empty list for a blank query', async () => {
    const { GET } = await import('@/app/api/youtube/search/route');
    const res = await GET(makeRequest('/api/youtube/search?q='));
    expect(await res.json()).toEqual({ results: [] });
  });

  it('resolves a pasted YouTube URL into a single direct video result', async () => {
    // youtube-sr getVideo is mocked through fetch; simulate a failure so the
    // direct-result path is used.
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { GET } = await import('@/app/api/youtube/search/route');

    const res = await GET(
      makeRequest('/api/youtube/search?q=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ')
    );
    const data = await res.json();
    expect(data.results).toHaveLength(1);
    expect(data.results[0].youtubeId).toBe('dQw4w9WgXcQ');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=3600');
  });

  it('always returns results (curated fallback) when every upstream tier fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { GET } = await import('@/app/api/youtube/search/route');

    const res = await GET(makeRequest('/api/youtube/search?q=next.js%20tutorial'));
    const data = await res.json();
    expect(Array.isArray(data.results)).toBe(true);
    expect(data.results.length).toBeGreaterThan(0);
    // Never falls back with more than the curated catalog for an unknown query
    expect(data.results[0]).toHaveProperty('thumbnailUrl');
  });

  it('clamps an abusive limit parameter instead of trusting it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { GET } = await import('@/app/api/youtube/search/route');

    const res = await GET(makeRequest('/api/youtube/search?q=test&limit=999999'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.results.length).toBeLessThanOrEqual(100);
  });
});

describe('GET /api/sponsorblock', () => {
  it('requires a videoID', async () => {
    const { GET } = await import('@/app/api/sponsorblock/route');
    const res = await GET(makeRequest('/api/sponsorblock'));
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.segments).toEqual([]);
  });

  it('maps a 404 upstream to an empty segment list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 404)));
    const { GET } = await import('@/app/api/sponsorblock/route');

    const res = await GET(makeRequest('/api/sponsorblock?videoID=dQw4w9WgXcQ'));
    const data = await res.json();
    expect(data.segments).toEqual([]);
    expect(data.videoID).toBe('dQw4w9WgXcQ');
  });

  it('normalizes raw SponsorBlock segments', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          { category: 'sponsor', segment: [0, 10], UUID: 'u1', votes: 5 },
          { category: 'intro', segment: [12, 18], UUID: 'u2', actionType: 'skip' },
        ])
      )
    );
    const { GET } = await import('@/app/api/sponsorblock/route');

    const res = await GET(makeRequest('/api/sponsorblock?videoID=dQw4w9WgXcQ'));
    const data = await res.json();
    expect(data.segments).toHaveLength(2);
    expect(data.segments[0]).toMatchObject({ category: 'sponsor', segment: [0, 10], UUID: 'u1' });
    expect(data.segments[1].actionType).toBe('skip');
  });

  it('degrades gracefully when upstream throws', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    const { GET } = await import('@/app/api/sponsorblock/route');

    const res = await GET(makeRequest('/api/sponsorblock?videoID=dQw4w9WgXcQ'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.segments).toEqual([]);
  });
});

describe('GET /api/dearrow/branding', () => {
  it('requires a videoID parameter', async () => {
    const { GET } = await import('@/app/api/dearrow/branding/route');
    const res = await GET(makeRequest('/api/dearrow/branding'));
    expect(res.status).toBe(400);
  });

  it('maps upstream 404 to empty branding (no branding exists)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'not found' }, 404)));
    const { GET } = await import('@/app/api/dearrow/branding/route');

    const res = await GET(makeRequest('/api/dearrow/branding?videoID=dQw4w9WgXcQ'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      titles: [],
      thumbnails: [],
      randomTime: null,
      videoDuration: null,
    });
  });

  it('passes through upstream branding data', async () => {
    const payload = { titles: [{ title: 'Better', votes: 3 }], thumbnails: [] };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(payload)));
    const { GET } = await import('@/app/api/dearrow/branding/route');

    const res = await GET(makeRequest('/api/dearrow/branding?videoID=yt-dQw4w9WgXcQ'));
    expect(await res.json()).toEqual(payload);
  });
});
