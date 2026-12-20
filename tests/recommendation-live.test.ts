import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';

/**
 * Live integration checks against the real YouTube InnerTube API.
 * Skipped unless ZENX_LIVE_TESTS=1 (deterministic tests live in
 * recommendations.test.ts and use mocked fetch).
 *
 * Run: ZENX_LIVE_TESTS=1 npx vitest run tests/recommendation-live.test.ts
 */

const live = process.env.ZENX_LIVE_TESTS === '1';
const makeRequest = (url: string) => new NextRequest(new URL(url, 'http://localhost'));

describe.skipIf(!live)('live recommendation integration', () => {
  it('home feed returns real videos and distinct pages', async () => {
    const { GET } = await import('@/app/api/youtube/trending/route');
    const p1 = await (await GET(makeRequest('/api/youtube/trending?category=Music&page=1&limit=20'))).json();
    const p2 = await (await GET(makeRequest('/api/youtube/trending?category=Music&page=2&limit=20'))).json();

    console.log(`[live] home page1: ${p1.results.length} results (source=${p1.source}), page2: ${p2.results.length}`);
    expect(p1.results.length).toBeGreaterThan(0);
    expect(p2.results.length).toBeGreaterThan(0);

    const ids1 = new Set(p1.results.map((v: any) => v.youtubeId));
    const overlap = p2.results.filter((v: any) => ids1.has(v.youtubeId));
    expect(overlap).toHaveLength(0);

    // Real metadata, not placeholders
    expect(p1.results[0].title).toBeTruthy();
    expect(p1.results[0].thumbnailUrl).toContain('ytimg.com');
  }, 60000);

  it('watch-page related videos come from InnerTube /next', async () => {
    const { GET } = await import('@/app/api/youtube/related/route');
    const res = await GET(
      makeRequest('/api/youtube/related?videoId=dQw4w9WgXcQ&title=Rick%20Astley&channel=Rick%20Astley&limit=20')
    );
    const data = await res.json();
    console.log(`[live] related dQw4w9WgXcQ: ${data.results.length} results (source=${data.source}, hasMore=${data.hasMore})`);

    expect(data.results.length).toBeGreaterThan(0);
    expect(data.results.some((v: any) => v.youtubeId === 'dQw4w9WgXcQ')).toBe(false);
    expect(new Set(data.results.map((v: any) => v.youtubeId)).size).toBe(data.results.length);
    expect(data.source).toBe('innertube-next');
  }, 60000);
});
