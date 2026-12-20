import { NextRequest, NextResponse } from 'next/server';
import YouTube from 'youtube-sr';
import { Video } from '@/types';
import { safeFetchYouTube } from '@/lib/youtube-fetch';
import {
  TimedCache,
  dedupeVideos,
  extractInitialData,
  extractVideos,
  innertubePost,
  singleFlight,
} from '@/lib/youtube-recommendations';

export const dynamic = 'force-dynamic';

/**
 * Home feed. Builds a large, deduplicated pool of real YouTube videos from the
 * sources that actually work today, then serves it page by page.
 *
 * Sources, in priority order:
 *   1. Topic search via InnerTube (per category, or a varied default mix).
 *   2. Channel feed for the topics' top creators (`/browse` with uploads).
 *   3. Result pages (HTML) as a resilience tier.
 *   4. Curated catalog only when every live tier produced nothing.
 *
 * Diagnosed before rewrite: the previous implementation shuffled a tiny pool on
 * every request and ignored `page`, so "Load more" returned duplicates and the
 * feed could not grow.
 */

const TOPIC_POOLS: Record<string, string[]> = {
  Viral: ['video viral trending indonesia', 'momen viral terbaru', 'video paling banyak ditonton minggu ini'],
  Music: ['lagu hits populer indonesia', 'music mix terbaru', 'official music video terbaru'],
  Gaming: ['gameplay gaming indonesia terbaru', 'momen seru gaming', 'review game baru'],
  Tech: ['review gadget terbaru', 'teknologi smartphone review', 'unboxing gadget 2026'],
  Podcasts: ['podcast indonesia terbaru', 'obrolan podcast inspiratif', 'podcast edukasi'],
  Entertainment: ['trailer film terbaru', 'video hiburan lucu', 'reaksi video viral'],
  Food: ['kuliner jalanan viral', 'review makanan enak', 'resep masakan mudah'],
  News: ['berita terkini indonesia', 'berita hari ini', 'kabar terbaru'],
};

const DEFAULT_MIX = [
  'video populer indonesia hari ini',
  'trending youtube indonesia',
  'video edukasi menarik',
  'dokumenter indonesia menarik',
  'video santai hiburan',
  'tutorial bermanfaat terbaru',
  'olahraga highlights terbaru',
  'sains dan teknologi menarik',
];

const CATEGORY_ALIASES: Record<string, string> = {
  '🔥 Rame & Viral': 'Viral',
  'Rame & Viral': 'Viral',
  'TikTok Hits': 'Viral',
  'Live Replay': 'News',
  Comedy: 'Entertainment',
};

const poolCache = new TimedCache<{ videos: Video[]; source: string }>(60);
const POOL_TTL_MS = 10 * 60 * 1000;
const POOL_TARGET = 80;
const inFlight = new Map<string, Promise<{ videos: Video[]; source: string } | null>>();

function normaliseCategory(raw: string): { key: string; topic: string | null } {
  if (!raw || raw.toLowerCase() === 'all') return { key: 'all', topic: null };
  const clean = raw.replace(/^[^\w\s&🔥]+/, '').trim();
  const canonical = CATEGORY_ALIASES[raw] || CATEGORY_ALIASES[clean] || clean;
  const topic = TOPIC_POOLS[canonical] ? canonical : null;
  return { key: (topic || canonical || raw).toLowerCase(), topic };
}

/** Rotate through a topic list so consecutive pages never ask the same query. */
function rotate<T>(list: T[], page: number, offset = 0): T[] {
  if (list.length === 0) return [];
  const start = (page - 1 + offset) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}

async function searchTopic(query: string, category: string, limit: number): Promise<Video[]> {
  const data = await innertubePost('search', { query }, 5000);
  if (data) {
    const videos = extractVideos(data, { category, limit });
    if (videos.length > 0) return videos;
  }

  try {
    const list = await YouTube.search(query, { limit, type: 'video', safeSearch: false });
    return (list || [])
      .filter((item: any) => item?.id && item?.title)
      .map(
        (item: any): Video => ({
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
          category,
          tags: [category, item.channel?.name || 'YouTube'],
          commentsCount: 0,
        })
      );
  } catch {
    return [];
  }
}

/** Resilience tier: YouTube's HTML results page. */
async function searchTopicHtml(query: string, category: string, limit: number): Promise<Video[]> {
  const html = await safeFetchYouTube(
    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D`,
    2,
    5500
  );
  const data = extractInitialData(html);
  if (!data) return [];
  return extractVideos(data, { category, limit });
}

/**
 * Channel uploads via InnerTube `/browse`. Gives the feed real channel anchors
 * (similar-channel recommendations) instead of only keyword searches.
 */
async function channelUploads(channelId: string, category: string, limit: number): Promise<Video[]> {
  if (!channelId.startsWith('UC') || channelId.length !== 24) return [];
  const data = await innertubePost('browse', { browseId: channelId, params: 'EgZ2aWRlb3PyBgQKAjoA' }, 5000, 0);
  if (!data) return [];
  return extractVideos(data, { category, limit });
}

async function buildPool(
  categoryRaw: string,
  page: number,
  interests: string
): Promise<{ videos: Video[]; source: string } | null> {
  const { key, topic } = normaliseCategory(categoryRaw);
  const interestKey = interests ? `:${interests.slice(0, 60)}` : '';
  const cacheKey = `pool:${key}:${page}${interestKey}`;
  const cached = poolCache.get(cacheKey);
  if (cached) return cached;

  const queries = topic && TOPIC_POOLS[topic] ? rotate(TOPIC_POOLS[topic], page) : rotate(DEFAULT_MIX, page);
  // Local viewing history is only used to bias the general (All) feed, and only
  // on the first page so later pages stay broad.
  if (!topic && page === 1 && interests) {
    const active = interests.split('|').map((t) => t.trim()).filter(Boolean);
    if (active.length > 0) {
      queries.unshift(active.slice(0, 2).map((t) => t.split(/\s+/).slice(0, 6).join(' ')).join(' '));
    }
  }
  const category = topic || (key === 'all' ? 'Recommended' : categoryRaw);

  const searchResults = await Promise.all(queries.slice(0, 4).map((q) => searchTopic(q, category, 25)));
  let merged = dedupeVideos(searchResults);

  if (merged.length < 20) {
    const htmlResults = await Promise.all(queries.slice(0, 2).map((q) => searchTopicHtml(q, category, 20)));
    merged = dedupeVideos([merged, ...htmlResults]);
  }

  // Anchor the feed on a few real channels found in the search results.
  if (merged.length > 0) {
    const channelIds = Array.from(new Set(merged.map((v) => v.channelId).filter((id) => id.startsWith('UC')))).slice(0, 3);
    if (channelIds.length > 0) {
      const uploads = await Promise.all(channelIds.map((id) => channelUploads(id, category, 15)));
      merged = dedupeVideos([merged, ...uploads]);
    }
  }

  if (merged.length === 0) return null;

  const result = { videos: merged.slice(0, POOL_TARGET), source: 'innertube-multi-source' };
  poolCache.set(cacheKey, result, POOL_TTL_MS);
  return result;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const categoryRaw = searchParams.get('category') || 'All';
  const page = Math.min(Math.max(parseInt(searchParams.get('page') || '1', 10) || 1, 1), 50);
  const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '40', 10) || 40, 1), 60);
  const refresh = searchParams.get('refresh') === 'true';
  const interests = (searchParams.get('interests') || '').slice(0, 240);
  const { key } = normaliseCategory(categoryRaw);

  if (refresh) {
    const interestKey = interests ? `:${interests.slice(0, 60)}` : '';
    for (let p = 1; p <= 6; p++) poolCache.delete(`pool:${key}:${p}${interestKey}`);
  }

  try {
    // Build enough pages to fill this request, reusing the cache for earlier ones.
    const wanted = page * limit;
    const lists: Video[][] = [];
    const sourceKeys: string[] = [];
    const interestKey = interests ? `:${interests.slice(0, 60)}` : '';

    for (let p = 1; p <= Math.min(page, 6); p++) {
      const flightKey = `pool:${key}:${p}${interestKey}`;
      const pool = await singleFlight(inFlight, flightKey, () => buildPool(categoryRaw, p, interests));
      if (pool) {
        lists.push(pool.videos);
        sourceKeys.push(pool.source);
      }
      if (lists.reduce((sum, list) => sum + list.length, 0) >= wanted) break;
    }

    const all = dedupeVideos(lists);

    if (all.length === 0) {
      return NextResponse.json(
        {
          results: [],
          count: 0,
          page,
          hasMore: false,
          source: 'empty',
          error: 'No recommendations available right now',
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const start = (page - 1) * limit;
    const results = all.slice(start, start + limit);

    return NextResponse.json(
      {
        results,
        count: results.length,
        total: all.length,
        page,
        hasMore: results.length === limit,
        source: sourceKeys[sourceKeys.length - 1] || 'innertube-multi-source',
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=86400',
        },
      }
    );
  } catch (error) {
    console.error('Home feed notice:', error);
    return NextResponse.json(
      { results: [], count: 0, page, hasMore: false, source: 'error', error: 'Recommendation fetch failed' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
