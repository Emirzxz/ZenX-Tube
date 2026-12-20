import { describe, it, expect, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  dedupeVideos,
  extractContinuationToken,
  extractInitialData,
  extractVideos,
  extractWatchNextToken,
  innertubePost,
  relevanceScore,
  TimedCache,
  singleFlight,
} from '@/lib/youtube-recommendations';

const makeRequest = (url: string) => new NextRequest(new URL(url, 'http://localhost'));
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Minimal shape of the current watch-next payload (lockupViewModel). */
function lockup(id: string, title: string, channel = 'Creator') {
  return {
    lockupViewModel: {
      contentId: id,
      contentType: 'LOCKUP_CONTENT_TYPE_VIDEO',
      contentImage: {
        thumbnailViewModel: {
          image: { sources: [{ url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, width: 336, height: 188 }] },
          overlays: [
            {
              thumbnailBottomOverlayViewModel: {
                badges: [
                  {
                    thumbnailBadgeViewModel: {
                      text: '4.53',
                      inlinePlaybackBadgeData: { replicateAsTimestamp: true },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
      metadata: {
        lockupMetadataViewModel: {
          title: { content: title },
          image: {
            decoratedAvatarViewModel: {
              avatar: { avatarViewModel: { image: { sources: [{ url: 'https://yt3.ggpht.com/a=s88' }] } } },
              rendererContext: {
                commandContext: {
                  onTap: { innertubeCommand: { browseEndpoint: { browseId: 'UCchannel1234567890123456' } } },
                },
              },
            },
          },
          metadata: {
            contentMetadataViewModel: {
              metadataRows: [
                { metadataParts: [{ text: { content: channel } }] },
                {
                  metadataParts: [
                    { text: { content: '1,2 jt' }, accessibilityLabel: '1,2 juta x ditonton' },
                    { text: { content: '3 hari yang lalu' } },
                  ],
                },
              ],
            },
          },
        },
      },
    },
  };
}

function videoRenderer(id: string, title: string) {
  return {
    videoRenderer: {
      videoId: id,
      title: { runs: [{ text: title }] },
      ownerText: { runs: [{ text: 'Channel X', navigationEndpoint: { browseEndpoint: { browseId: 'UCx' } } }] },
      viewCountText: { simpleText: '45 rb x ditonton' },
      lengthText: { simpleText: '12:30' },
      publishedTimeText: { simpleText: '2 hari yang lalu' },
      thumbnail: { thumbnails: [{ url: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }] },
    },
  };
}

function watchNextPage(videoIds: string[], token?: string) {
  const results: any[] = videoIds.map((id) => ({ lockupViewModel: lockup(id, `Video ${id}`).lockupViewModel }));
  if (token) {
    results.push({
      continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token } } },
    });
  }
  return { contents: { twoColumnWatchNextResults: { secondaryResults: { secondaryResults: { results } } } } };
}

function continuationPage(videoIds: string[], token?: string) {
  const items: any[] = videoIds.map((id) => lockup(id, `Video ${id}`));
  if (token) items.push({ continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token } } } });
  return { onResponseReceivedEndpoints: [{ appendContinuationItemsAction: { continuationItems: items } }] };
}

function searchPage(videoIds: string[]) {
  return {
    contents: {
      twoColumnSearchResultsRenderer: {
        primaryContents: {
          sectionListRenderer: { contents: videoIds.map((id) => ({ itemSectionRenderer: { contents: [videoRenderer(id, `Search ${id}`)] } })) },
        },
      },
    },
  };
}

const ID = (n: number) => `vid${String(n).padStart(8, '0')}`; // 11 chars

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('recommendation parser', () => {
  it('extracts current-format lockupViewModel recommendation cards', () => {
    const data = watchNextPage([ID(1), ID(2)]);
    const videos = extractVideos(data, { category: 'Related' });
    expect(videos).toHaveLength(2);
    expect(videos[0]).toMatchObject({
      id: `yt-${ID(1)}`,
      youtubeId: ID(1),
      title: `Video ${ID(1)}`,
      channelTitle: 'Creator',
      channelId: 'UCchannel1234567890123456',
      duration: '4:53',
      category: 'Related',
    });
    expect(videos[0].views).toBe(1_200_000);
  });

  it('still parses legacy videoRenderer cards (search)', () => {
    const videos = extractVideos(searchPage([ID(3)]), { category: 'Search' });
    expect(videos).toHaveLength(1);
    expect(videos[0]).toMatchObject({ youtubeId: ID(3), title: 'Search vid00000003', duration: '12:30', views: 45_000 });
  });

  it('deduplicates and honours exclusions', () => {
    const listA = extractVideos(watchNextPage([ID(1), ID(2), ID(3)]));
    const listB = extractVideos(searchPage([ID(2), ID(3), ID(4)]));
    const merged = dedupeVideos([listA, listB], [ID(99)]);
    expect(merged.map((v) => v.youtubeId)).toEqual([ID(1), ID(2), ID(3), ID(4)]);
  });

  it('handles malformed / empty payloads without throwing', () => {
    expect(extractVideos(null)).toEqual([]);
    expect(extractVideos({ foo: { lockupViewModel: { contentId: 'bad' } } })).toEqual([]);
    expect(extractVideos({ lockupViewModel: { contentId: ID(5) } })).toEqual([]); // no title
  });

  it('reads the continuation token from watch-next and continuation pages', () => {
    const page = watchNextPage([ID(1)], 'TOKEN_A');
    expect(extractWatchNextToken(page)).toBe('TOKEN_A');
    const cont = continuationPage([ID(2)], 'TOKEN_B');
    expect(extractContinuationToken(cont.onResponseReceivedEndpoints[0].appendContinuationItemsAction.continuationItems)).toBe('TOKEN_B');
  });

  it('parses ytInitialData from both legacy script and new id-tagged script', () => {
    const payload = JSON.stringify({ contents: {} });
    expect(extractInitialData(`<script>var ytInitialData = ${payload};</script>`)).toEqual({ contents: {} });
    expect(extractInitialData(`<script id="yt-initial-data" type="application/json">${payload}</script>`)).toEqual({
      contents: {},
    });
    expect(extractInitialData('<html>no data</html>')).toBeNull();
    expect(extractInitialData(null)).toBeNull();
  });

  it('scores same-channel and overlapping-title videos higher', () => {
    const base = extractVideos(searchPage([ID(1), ID(2)]))[0];
    const same = relevanceScore({ ...base, channelTitle: 'Mine' }, { channelTitle: 'Mine', title: 'react hooks tutorial', category: 'Tech' });
    const other = relevanceScore({ ...base, channelTitle: 'Other', title: 'cooking' }, { channelTitle: 'Mine', title: 'react hooks tutorial', category: 'Music' });
    expect(same).toBeGreaterThan(other);
  });
});

describe('reliability helpers', () => {
  it('retries a transient 500 once, then succeeds', async () => {
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => {
        calls++;
        return calls === 1 ? jsonResponse({}, 500) : jsonResponse({ ok: true });
      })
    );
    const result = await innertubePost('search', { query: 'x' }, 1000, 1);
    expect(result).toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  it('does not retry a 4xx response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, 400));
    vi.stubGlobal('fetch', fetchMock);
    const result = await innertubePost('search', { query: 'x' }, 1000, 1);
    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns null on timeout/network failure instead of throwing', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));
    expect(await innertubePost('search', { query: 'x' }, 10, 1)).toBeNull();
  });

  it('coalesces concurrent identical requests', async () => {
    let calls = 0;
    const inflight = new Map<string, Promise<number>>();
    const fn = () => new Promise<number>((resolve) => setTimeout(() => resolve(++calls), 5));
    const [a, b] = await Promise.all([
      singleFlight(inflight, 'k', fn),
      singleFlight(inflight, 'k', fn),
    ]);
    expect(a).toBe(b);
    expect(calls).toBe(1);
  });

  it('expires cached entries after their TTL', () => {
    vi.useFakeTimers();
    try {
      const cache = new TimedCache<string>(10);
      cache.set('k', 'v', 1000);
      expect(cache.get('k')).toBe('v');
      vi.advanceTimersByTime(1001);
      expect(cache.get('k')).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('GET /api/youtube/related', () => {
  it('returns lockup-based recommendations from InnerTube /next and follows one continuation', async () => {
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}'));
      if (body.continuation === 'TOK1') return jsonResponse(continuationPage([ID(4), ID(5)], 'TOK2'));
      return jsonResponse(watchNextPage([ID(1), ID(2), ID(3)], 'TOK1'));
    });
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await import('@/app/api/youtube/related/route');

    const res = await GET(makeRequest('/api/youtube/related?videoId=AAAAAAAAAAA&limit=10'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.source).toBe('innertube-next');
    expect(data.results.map((v: any) => v.youtubeId)).toEqual([ID(1), ID(2), ID(3), ID(4), ID(5)]);
    expect(data.hasMore).toBe(true);
  });

  it('never includes the video being watched', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(watchNextPage(['BBBBBBBBBBB', ID(1)], 'TOK1')))
    );
    const { GET } = await import('@/app/api/youtube/related/route');
    const res = await GET(makeRequest('/api/youtube/related?videoId=BBBBBBBBBBB&limit=10'));
    const data = await res.json();
    expect(data.results.map((v: any) => v.youtubeId)).toEqual([ID(1)]);
  });

  it('falls back to InnerTube search when /next and HTML watch page fail', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes('/youtubei/v1/next')) return jsonResponse({}, 500);
      if (url.includes('/youtubei/v1/search')) return jsonResponse(searchPage([ID(6), ID(7)]));
      return jsonResponse({}, 503); // HTML watch page unavailable
    });
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await import('@/app/api/youtube/related/route');

    const res = await GET(
      makeRequest('/api/youtube/related?videoId=CCCCCCCCCCC&title=How%20to%20cook&channel=Chef&limit=10')
    );
    const data = await res.json();
    expect(data.source).toBe('innertube-search');
    expect(data.results.map((v: any) => v.youtubeId)).toEqual([ID(6), ID(7)]);
  });

  it('returns an explicit empty response (no fake data) when every source fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { GET } = await import('@/app/api/youtube/related/route');

    const res = await GET(makeRequest('/api/youtube/related?videoId=DDDDDDDDDDD&limit=10'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.results).toEqual([]);
    expect(data.hasMore).toBe(false);
    expect(data.error).toBeTruthy();
  });

  it('rejects a request with no identifying params', async () => {
    const { GET } = await import('@/app/api/youtube/related/route');
    const res = await GET(makeRequest('/api/youtube/related'));
    expect(res.status).toBe(400);
  });

  it('paginates without repeating items across pages', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || '{}'));
        if (body.continuation === 'TOK_P2') return jsonResponse(continuationPage([ID(4), ID(5)]));
        return jsonResponse(watchNextPage([ID(1), ID(2), ID(3)], 'TOK_P2'));
      })
    );
    const { GET } = await import('@/app/api/youtube/related/route');

    const r1 = await (await GET(makeRequest('/api/youtube/related?videoId=EEEEEEEEEEE&page=1&limit=3'))).json();
    const r2 = await (await GET(makeRequest('/api/youtube/related?videoId=EEEEEEEEEEE&page=2&limit=3'))).json();
    const r3 = await (await GET(makeRequest('/api/youtube/related?videoId=EEEEEEEEEEE&page=3&limit=3'))).json();
    const all = [...r1.results, ...r2.results, ...r3.results].map((v: any) => v.youtubeId);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toEqual([ID(1), ID(2), ID(3), ID(4), ID(5)]);
    expect(r3.hasMore).toBe(false);
  });
});

describe('GET /api/youtube/trending', () => {
  /** Mock InnerTube search returning a distinct video set per query. */
  function mockSearchMap() {
    const queryIndex = new Map<string, number>();
    let nextIndex = 1;
    return vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body || '{}'));
      if (url.includes('/youtubei/v1/search')) {
        const q = String(body.query || '');
        if (!queryIndex.has(q)) queryIndex.set(q, nextIndex++);
        const base = queryIndex.get(q)! * 100;
        // Stable ids per query so repeating a query yields the same videos.
        const ids = Array.from({ length: 12 }, (_, i) => ID(base + i));
        return jsonResponse(searchPage(ids));
      }
      return jsonResponse({ contents: {} }); // browse (channel uploads) empty
    });
  }

  it('returns live search results and reports hasMore', async () => {
    vi.stubGlobal('fetch', mockSearchMap());
    const { GET } = await import('@/app/api/youtube/trending/route');

    const res = await GET(makeRequest('/api/youtube/trending?category=TechPageA&page=1&limit=10'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.results.length).toBeGreaterThan(0);
    expect(data.hasMore).toBe(true);
    expect(new Set(data.results.map((v: any) => v.youtubeId)).size).toBe(data.results.length);
  });

  it('serves distinct pages for infinite scroll (no repeats)', async () => {
    vi.stubGlobal('fetch', mockSearchMap());
    const { GET } = await import('@/app/api/youtube/trending/route');

    const p1 = await (await GET(makeRequest('/api/youtube/trending?category=TechPageB&page=1&limit=8'))).json();
    const p2 = await (await GET(makeRequest('/api/youtube/trending?category=TechPageB&page=2&limit=8'))).json();
    const ids1 = p1.results.map((v: any) => v.youtubeId);
    const ids2 = p2.results.map((v: any) => v.youtubeId);
    expect(ids1.length).toBe(8);
    expect(ids2.length).toBe(8);
    expect(ids2.filter((id: string) => ids1.includes(id))).toHaveLength(0);
  });

  it('returns an explicit empty result when every source fails (no fake success)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const { GET } = await import('@/app/api/youtube/trending/route');

    const res = await GET(makeRequest('/api/youtube/trending?category=EmptyCat&page=1&limit=10'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.results).toEqual([]);
    expect(data.hasMore).toBe(false);
    expect(data.error).toBeTruthy();
  });

  it('clamps abusive page and limit params', async () => {
    vi.stubGlobal('fetch', mockSearchMap());
    const { GET } = await import('@/app/api/youtube/trending/route');
    const res = await GET(makeRequest('/api/youtube/trending?category=ClampCat&page=9999&limit=99999'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.results.length).toBeLessThanOrEqual(60);
    expect(data.page).toBe(50);
  });
});
