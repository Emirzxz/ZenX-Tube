import { NextRequest, NextResponse } from 'next/server';
import YouTube from 'youtube-sr';
import { Video } from '@/types';
import { safeFetchYouTube } from '@/lib/youtube-fetch';
import {
  TimedCache,
  continuationItems,
  dedupeVideos,
  extractContinuationToken,
  extractInitialData,
  extractVideos,
  extractWatchNextToken,
  innertubePost,
  relevanceScore,
} from '@/lib/youtube-recommendations';

export const dynamic = 'force-dynamic';

interface RelatedEntry {
  items: Video[];
  token: string | null;
  source: string;
  expires: number;
}

// Watch-page related lists are cached per video so scrolling "Up next" and
// re-opening the same video do not hammer YouTube.
const relatedCache = new TimedCache<RelatedEntry>(300);
const CACHE_TTL_MS = 5 * 60 * 1000;

// Concurrent requests for the same video share one upstream fetch.
const inFlight = new Map<string, Promise<RelatedEntry | null>>();

function cleanVideoId(raw: string): string {
  return raw
    .replace(/^short-yt-/, '')
    .replace(/^short-/, '')
    .replace(/^yt-/, '')
    .trim();
}

function getSearchKeywords(title: string, channelTitle: string): string {
  if (!title) return channelTitle || '';
  const clean = title
    .replace(/[\[\](){}#|]/g, ' ')
    .replace(
      /\b(official music video|official video|official audio|full album|video clip|4k|hd|mv|lyrics?|full video|terbaru)\b/gi,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
  const words = clean.split(' ').filter((w) => w.length > 2);
  return words.slice(0, 6).join(' ') || clean;
}

/** Newest format of the watch page "Up next" list (lockupViewModel). */
async function fetchViaNext(videoId: string, limit: number, followPages = 1): Promise<RelatedEntry | null> {
  const data = await innertubePost('next', { videoId }, 5000);
  if (!data) return null;

  const items = extractVideos(data, { category: 'Related', limit, exclude: [videoId] });
  let token = extractWatchNextToken(data);
  const source = 'innertube-next';

  if (items.length === 0 && !token) return null;

  // Pull one continuation page so the first response is already substantial.
  for (let page = 0; page < followPages && items.length < limit && token; page++) {
    const pageData = await innertubePost('next', { continuation: token }, 5000, 0);
    if (!pageData) break;
    const appended = continuationItems(pageData);
    const more = extractVideos(appended, {
      category: 'Related',
      limit: limit - items.length,
      exclude: [videoId],
      seen: new Set(items.map((v) => v.youtubeId)),
    });
    if (more.length === 0) {
      token = null;
      break;
    }
    items.push(...more);
    token = extractContinuationToken(appended);
  }

  return { items, token, source, expires: Date.now() + CACHE_TTL_MS };
}

/** HTML watch page scrape (legacy fallback). */
async function fetchViaWatchHtml(videoId: string, limit: number): Promise<RelatedEntry | null> {
  const html = await safeFetchYouTube(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, 2, 6000);
  if (!html) return null;
  const data = extractInitialData(html);
  if (!data) return null;

  const items = extractVideos(
    data?.contents?.twoColumnWatchNextResults?.secondaryResults || data,
    { category: 'Related', limit, exclude: [videoId] }
  );
  if (items.length === 0) return null;
  return { items, token: extractWatchNextToken(data), source: 'watch-html', expires: Date.now() + CACHE_TTL_MS };
}

/** Topic search derived from the current video's title + channel. */
async function fetchViaSearch(videoId: string, title: string, channel: string, limit: number): Promise<RelatedEntry | null> {
  const keywords = getSearchKeywords(title, channel);
  const query = channel && keywords ? `${channel} ${keywords}` : keywords || channel;
  if (!query.trim()) return null;

  const data = await innertubePost('search', { query }, 5000);
  if (data) {
    const items = extractVideos(data, { category: 'Related', limit, exclude: [videoId] });
    if (items.length > 0) {
      return { items, token: null, source: 'innertube-search', expires: Date.now() + CACHE_TTL_MS };
    }
  }

  try {
    const list = await YouTube.search(query, { limit: limit + 5, type: 'video', safeSearch: false });
    const items = (list || []).map((item: any) => ({
      id: `yt-${item.id}`,
      youtubeId: item.id,
      title: item.title,
      description: item.description || '',
      channelTitle: item.channel?.name || 'YouTube Creator',
      channelId: item.channel?.id || `c-${item.id}`,
      channelAvatar: item.channel?.icon?.url || '',
      subscriberCount: item.channel?.subscribers || '',
      verified: Boolean(item.channel?.verified),
      thumbnailUrl: item.thumbnail?.url || `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`,
      views: typeof item.views === 'number' ? item.views : 0,
      likes: 0,
      dislikes: 0,
      uploadedAt: item.uploadedAt || '',
      duration: item.durationFormatted || '',
      category: 'Related',
      tags: [item.channel?.name || 'YouTube', 'Related'],
      commentsCount: 0,
    })) as Video[];
    if (items.length > 0) {
      return { items, token: null, source: 'youtube-sr', expires: Date.now() + CACHE_TTL_MS };
    }
  } catch {
    // fall through
  }
  return null;
}

async function resolveRelated(
  videoId: string,
  title: string,
  channel: string,
  limit: number
): Promise<RelatedEntry | null> {
  const cacheKey = videoId || `q:${(channel + title).toLowerCase()}`;
  const cached = relatedCache.get(cacheKey);
  if (cached) return cached;

  const existing = inFlight.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    // Relevance order: watch-next → HTML watch page → topic search.
    const tiers: Array<() => Promise<RelatedEntry | null>> = [];
    if (videoId) {
      tiers.push(() => fetchViaNext(videoId, limit));
      tiers.push(() => fetchViaWatchHtml(videoId, limit));
    }
    tiers.push(() => fetchViaSearch(videoId, title, channel, limit));

    const lists: Video[][] = [];
    let source = 'empty';
    let token: string | null = null;

    for (const tier of tiers) {
      try {
        const entry = await tier();
        if (!entry) continue;
        lists.push(entry.items);
        source = entry.source;
        token = entry.token;
        // Enough relevant material after the first productive tier?
        if (dedupeVideos(lists, [videoId]).length >= Math.min(limit, 12)) break;
      } catch {
        // try next tier
      }
    }

    const merged = dedupeVideos(lists, [videoId]);
    if (merged.length === 0) return null;

    // Same-channel / same-topic items first, preserving YouTube's own order as
    // a stable tiebreaker.
    const ranked = merged
      .map((video, index) => ({ video, index, score: relevanceScore(video, { channelId: undefined, channelTitle: channel, title }) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((entry) => entry.video);

    const result: RelatedEntry = {
      items: ranked.slice(0, Math.max(limit, 40)),
      token,
      source,
      expires: Date.now() + CACHE_TTL_MS,
    };
    relatedCache.set(cacheKey, result, CACHE_TTL_MS);
    return result;
  })().finally(() => inFlight.delete(cacheKey));

  inFlight.set(cacheKey, promise);
  return promise;
}

/**
 * Extend a cached related list with the next YouTube continuation page.
 * Mutates the cached entry so later pages stay stable. Returns false when the
 * list cannot grow.
 */
async function extendRelated(cacheKey: string): Promise<boolean> {
  const entry = relatedCache.get(cacheKey);
  if (!entry || !entry.token) return false;

  const pageData = await innertubePost('next', { continuation: entry.token }, 5000, 0);
  if (!pageData) {
    entry.token = null;
    return false;
  }

  const appended = continuationItems(pageData);
  const more = extractVideos(appended, {
    category: 'Related',
    limit: 40,
    seen: new Set(entry.items.map((v) => v.youtubeId)),
  });
  entry.token = extractContinuationToken(appended);

  if (more.length === 0) return false;
  entry.items.push(...more);
  relatedCache.set(cacheKey, entry, CACHE_TTL_MS);
  return true;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const videoId = cleanVideoId(searchParams.get('videoId') || '');
  const title = searchParams.get('title') || '';
  const channel = searchParams.get('channel') || '';
  const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '20', 10) || 20, 1), 50);
  const page = Math.max(parseInt(searchParams.get('page') || '1', 10) || 1, 1);

  if (!videoId && !title && !channel) {
    return NextResponse.json(
      { results: [], page, hasMore: false, source: 'invalid' },
      { status: 400 }
    );
  }

  try {
    const entry = await resolveRelated(videoId, title, channel, Math.max(limit * 2, 40));
    if (!entry) {
      return NextResponse.json(
        { results: [], page, hasMore: false, source: 'empty', error: 'No recommendations available' },
        { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
      );
    }

    const cacheKey = videoId || `q:${(channel + title).toLowerCase()}`;
    const start = (page - 1) * limit;

    // A page beyond what is cached: pull continuation pages until it is filled
    // (bounded so a single request cannot loop forever).
    for (let attempt = 0; attempt < 3 && page > 1 && entry.items.length < (page - 1) * limit + 1; attempt++) {
      if (!(await extendRelated(cacheKey))) break;
    }

    const slice = entry.items.slice(start, start + limit);
    const canExtend = Boolean(entry.token) || start + limit < entry.items.length;

    return NextResponse.json(
      {
        results: slice,
        page,
        total: entry.items.length,
        hasMore: canExtend,
        source: entry.source,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
        },
      }
    );
  } catch (error) {
    console.warn('Related videos notice:', error);
    return NextResponse.json(
      { results: [], page, hasMore: false, source: 'error', error: 'Related lookup failed' },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
