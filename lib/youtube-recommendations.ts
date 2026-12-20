import { Video } from '@/types';
import { parseYouTubeViews } from './youtube-views';

/**
 * Shared YouTube recommendation parsing + reliability helpers.
 *
 * Why this exists: YouTube's watch-next / browse payloads stopped returning
 * `videoRenderer` / `compactVideoRenderer` and now emit `lockupViewModel`
 * (verified against the live API 2026-12). The old parsers therefore returned
 * zero recommendations. These helpers understand the current payload shape and
 * keep the fallback tiers (HTML scrape, InnerTube, youtube-sr) deduplicated.
 */

export const INNERTUBE_WEB = {
  clientName: 'WEB',
  clientVersion: '2.20240401.01.00',
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
};

const INNERTUBE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'User-Agent': INNERTUBE_WEB.userAgent,
  'X-YouTube-Client-Name': '1',
  'X-YouTube-Client-Version': INNERTUBE_WEB.clientVersion,
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
};

export function innertubeContext() {
  return {
    client: {
      hl: 'id',
      gl: 'ID',
      clientName: INNERTUBE_WEB.clientName,
      clientVersion: INNERTUBE_WEB.clientVersion,
    },
  };
}

/**
 * POST to an InnerTube endpoint with a bounded timeout and a single retry for
 * transient failures. Returns `null` instead of throwing so callers can move on
 * to the next tier.
 */
export async function innertubePost(
  endpoint: string,
  payload: Record<string, unknown>,
  timeoutMs = 5000,
  retries = 1
): Promise<any | null> {
  const url = `https://www.youtube.com/youtubei/v1/${endpoint}`;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: INNERTUBE_HEADERS,
        body: JSON.stringify({ context: innertubeContext(), ...payload }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      // 4xx means the request shape is wrong — retrying cannot help.
      if (res.status >= 400 && res.status < 500) return null;
      if (!res.ok) continue;
      return await res.json();
    } catch {
      // network error / timeout — retry once
    }
  }
  return null;
}

/** Small TTL cache with a hard entry cap (long-running server safety). */
export class TimedCache<T> {
  private map = new Map<string, { value: T; expires: number }>();

  constructor(private maxEntries = 200) {}

  get(key: string): T | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    return hit.value;
  }

  set(key: string, value: T, ttlMs: number): void {
    this.map.set(key, { value, expires: Date.now() + ttlMs });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest === undefined) break;
      this.map.delete(oldest);
    }
  }

  delete(key: string): void {
    this.map.delete(key);
  }

  get size(): number {
    return this.map.size;
  }
}

/**
 * Coalesce concurrent identical requests: the second caller receives the first
 * caller's promise instead of hitting YouTube again.
 */
export function singleFlight<K, V>(map: Map<K, Promise<V>>, key: K, fn: () => Promise<V>): Promise<V> {
  const existing = map.get(key);
  if (existing) return existing;
  const promise = fn().finally(() => map.delete(key));
  map.set(key, promise);
  return promise;
}

/** Read the display text out of any YouTube text node. */
export function textOf(node: any): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number') return String(node);
  if (typeof node.content === 'string') return node.content;
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r: any) => r?.text || '').join('');
  return '';
}

/** Parse the `ytInitialData` embedded in a watch/search HTML page. */
export function extractInitialData(html: string | null): any | null {
  if (!html) return null;

  const markers = ['ytInitialData', 'yt-initial-data'];
  for (const marker of markers) {
    let from = 0;
    while (from < html.length) {
      const at = html.indexOf(marker, from);
      if (at < 0) break;
      from = at + marker.length;
      const brace = html.indexOf('{', from);
      if (brace < 0) break;
      const json = sliceJsonObject(html, brace);
      if (!json) continue;
      try {
        const parsed = JSON.parse(json);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {
        // keep scanning: an earlier mention may not be the payload
      }
    }
  }
  return null;
}

/** Extract one balanced JSON object starting at `start` (string-aware). */
function sliceJsonObject(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** "4.53" -> "4:53", "1.02.33" -> "1:02:33" */
function badgeDuration(raw: string): string {
  const parts = raw.trim().split('.').filter(Boolean);
  if (parts.length === 2) return `${parts[0]}:${parts[1].padStart(2, '0')}`;
  if (parts.length === 3) return `${parts[0]}:${parts[1].padStart(2, '0')}:${parts[2].padStart(2, '0')}`;
  return '';
}

function pickThumbnail(sources: any[] | undefined, videoId: string, fallbackUrl?: string): string {
  const url = Array.isArray(sources)
    ? [...sources].sort((a, b) => (b?.width || 0) - (a?.width || 0))[0]?.url
    : '';
  if (typeof url === 'string' && url.startsWith('http')) return url;
  if (fallbackUrl) return fallbackUrl;
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function makeVideo(partial: Partial<Video> & { youtubeId: string }): Video {
  return {
    id: `yt-${partial.youtubeId}`,
    youtubeId: partial.youtubeId,
    title: partial.title || 'YouTube Video',
    description: partial.description || '',
    channelTitle: partial.channelTitle || 'YouTube Creator',
    channelId: partial.channelId || `c-${partial.youtubeId}`,
    channelAvatar: partial.channelAvatar || '',
    subscriberCount: partial.subscriberCount || '',
    verified: partial.verified ?? false,
    thumbnailUrl: partial.thumbnailUrl || `https://i.ytimg.com/vi/${partial.youtubeId}/hqdefault.jpg`,
    views: partial.views ?? 0,
    likes: partial.likes ?? 0,
    dislikes: partial.dislikes ?? 0,
    uploadedAt: partial.uploadedAt || '',
    duration: partial.duration || '',
    category: partial.category || 'Recommended',
    tags: partial.tags || [],
    commentsCount: partial.commentsCount ?? 0,
    isLive: partial.isLive,
  };
}

/** Current-format recommendation card (`lockupViewModel`). */
function fromLockup(lockup: any, category: string): Video | null {
  const videoId: string = lockup?.contentId || '';
  if (!/^[\w-]{11}$/.test(videoId)) return null;

  const meta = lockup?.metadata?.lockupMetadataViewModel;
  const title = textOf(meta?.title);
  if (!title) return null;

  const rows: any[] = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];
  const channelTitle = textOf(rows[0]?.metadataParts?.[0]?.text) || 'YouTube Creator';
  const channelId =
    meta?.image?.decoratedAvatarViewModel?.rendererContext?.commandContext?.onTap?.innertubeCommand?.browseEndpoint
      ?.browseId || `c-${videoId}`;
  const avatarSources = meta?.image?.decoratedAvatarViewModel?.avatar?.avatarViewModel?.image?.sources;

  const stats: any[] = rows[1]?.metadataParts || [];
  const viewsRaw = stats[0]?.accessibilityLabel || textOf(stats[0]?.text);
  const uploadedAt = textOf(stats[1]?.text);

  const overlays: any[] = lockup?.contentImage?.thumbnailViewModel?.overlays || [];
  let duration = '';
  let isLive = false;
  for (const overlay of overlays) {
    const badges = overlay?.thumbnailBottomOverlayViewModel?.badges || [];
    for (const badge of badges) {
      const vm = badge?.thumbnailBadgeViewModel;
      if (!vm) continue;
      const text = String(vm.text || '');
      if (/live/i.test(text) || /live/i.test(vm?.style || '')) {
        isLive = true;
        continue;
      }
      if (!duration && (/^\d+(\.\d+){1,2}$/.test(text) || vm?.inlinePlaybackBadgeData?.replicateAsTimestamp)) {
        duration = badgeDuration(text);
      }
    }
  }

  return makeVideo({
    youtubeId: videoId,
    title,
    channelTitle,
    channelId,
    channelAvatar: typeof avatarSources?.[0]?.url === 'string' ? avatarSources[0].url : '',
    views: parseYouTubeViews(viewsRaw, null, 0),
    uploadedAt,
    duration: isLive ? 'LIVE' : duration,
    isLive,
    category,
    tags: [channelTitle, category],
    thumbnailUrl: pickThumbnail(lockup?.contentImage?.thumbnailViewModel?.image?.sources, videoId),
  });
}

/** Legacy search/watch card (`videoRenderer`, still used by search HTML). */
function fromVideoRenderer(v: any, category: string): Video | null {
  const videoId: string = v?.videoId || '';
  if (!/^[\w-]{11}$/.test(videoId)) return null;
  const title = textOf(v?.title);
  if (!title || title.length < 2) return null;

  const channelTitle =
    textOf(v?.ownerText) || textOf(v?.shortBylineText) || textOf(v?.longBylineText) || 'YouTube Creator';
  const channelId =
    v?.ownerText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId ||
    v?.shortBylineText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId ||
    `c-${videoId}`;

  const badges: any[] = v?.badges || v?.ownerBadges || [];
  const isLive = badges.some((b: any) => /live/i.test(b?.metadataBadgeRenderer?.label || ''));

  return makeVideo({
    youtubeId: videoId,
    title,
    description: textOf(v?.detailedMetadataSnippets?.[0]?.snippetText),
    channelTitle,
    channelId,
    channelAvatar:
      v?.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails?.[0]?.url || '',
    verified: Boolean(v?.ownerBadges?.length || badges.length),
    views: parseYouTubeViews(v?.viewCountText, v?.shortViewCountText, 0),
    uploadedAt: textOf(v?.publishedTimeText),
    duration: isLive ? 'LIVE' : textOf(v?.lengthText) || badgeDuration(textOf(v?.thumbnailOverlays?.[0]?.thumbnailOverlayTimeStatusRenderer?.text).replace(':', '.')),
    isLive,
    category,
    tags: [channelTitle, category],
    thumbnailUrl: pickThumbnail(v?.thumbnail?.thumbnails, videoId),
  });
}

/** Channel-page card (`gridVideoRenderer`). */
function fromGridVideoRenderer(v: any, category: string): Video | null {
  const videoId: string = v?.videoId || '';
  if (!/^[\w-]{11}$/.test(videoId)) return null;
  const title = textOf(v?.title);
  if (!title) return null;
  const channelTitle = textOf(v?.shortBylineText) || textOf(v?.longBylineText) || 'YouTube Creator';

  return makeVideo({
    youtubeId: videoId,
    title,
    channelTitle,
    channelId: v?.shortBylineText?.runs?.[0]?.navigationEndpoint?.browseEndpoint?.browseId || `c-${videoId}`,
    views: parseYouTubeViews(v?.viewCountText, v?.shortViewCountText, 0),
    uploadedAt: textOf(v?.publishedTimeText),
    duration: textOf(v?.lengthText),
    category,
    tags: [channelTitle, category],
    thumbnailUrl: pickThumbnail(v?.thumbnail?.thumbnails, videoId),
  });
}

export interface ExtractOptions {
  category?: string;
  limit?: number;
  /** Video IDs that must never be returned (e.g. the video being watched). */
  exclude?: Iterable<string>;
  /** Seed for the duplicate filter; entries are added as videos are found. */
  seen?: Set<string>;
}

const RENDERER_PARSERS: Record<string, (node: any, category: string) => Video | null> = {
  videoRenderer: fromVideoRenderer,
  compactVideoRenderer: fromVideoRenderer,
  gridVideoRenderer: fromGridVideoRenderer,
  lockupViewModel: fromLockup,
};

/**
 * Walk any YouTube JSON payload and extract every recognised video card,
 * deduplicated by YouTube id. Handles the current `lockupViewModel` format
 * together with the legacy renderers.
 */
export function extractVideos(data: any, options: ExtractOptions = {}): Video[] {
  const limit = Math.min(Math.max(options.limit ?? 40, 1), 100);
  const category = options.category || 'Recommended';
  const seen = options.seen || new Set<string>();
  for (const id of options.exclude || []) seen.add(id);

  const results: Video[] = [];

  const walk = (node: any) => {
    if (!node || typeof node !== 'object' || results.length >= limit) return;

    for (const key of Object.keys(RENDERER_PARSERS)) {
      const candidate = node[key];
      if (!candidate || typeof candidate !== 'object') continue;
      const video = RENDERER_PARSERS[key](candidate, category);
      if (video && !seen.has(video.youtubeId)) {
        seen.add(video.youtubeId);
        results.push(video);
      }
    }

    if (results.length >= limit) return;
    for (const key of Object.keys(node)) {
      walk(node[key]);
      if (results.length >= limit) return;
    }
  };

  walk(data);
  return results;
}

/** Continuation token for the watch-page "Up next" list. */
export function extractWatchNextToken(data: any): string | null {
  const sections: any[] = data?.contents?.twoColumnWatchNextResults?.secondaryResults?.secondaryResults?.results || [];
  for (const section of sections) {
    const token = section?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
    if (typeof token === 'string' && token) return token;
  }
  return findFirstToken(data);
}

/** Items appended by a `/next` continuation response. */
export function continuationItems(data: any): any[] {
  const items: any[] = [];
  const endpoints: any[] = data?.onResponseReceivedEndpoints || [];
  for (const endpoint of endpoints) {
    const appended = endpoint?.appendContinuationItemsAction?.continuationItems;
    if (Array.isArray(appended)) items.push(...appended);
  }
  if (items.length === 0) {
    const fallback = data?.continuationContents?.sectionListContinuation?.contents;
    if (Array.isArray(fallback)) items.push(...fallback);
  }
  return items;
}

function findFirstToken(node: any): string | null {
  if (!node || typeof node !== 'object') return null;
  const token = node?.continuationCommand?.token;
  if (typeof token === 'string' && token) return token;
  for (const key of Object.keys(node)) {
    const found = findFirstToken(node[key]);
    if (found) return found;
  }
  return null;
}

/** Continuation token after a page of appended items. */
export function extractContinuationToken(items: any[]): string | null {
  for (const item of items) {
    const token = item?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
    if (typeof token === 'string' && token) return token;
  }
  return null;
}

/** Normalised duplicate key for a video, independent of source prefix. */
export function videoKey(video: { id?: string; youtubeId?: string }): string {
  if (video.youtubeId) return video.youtubeId;
  return (video.id || '')
    .replace(/^short-yt-/, '')
    .replace(/^short-/, '')
    .replace(/^yt-/, '');
}

/** Keep the first occurrence of each video and drop excluded ids. */
export function dedupeVideos<T extends { id?: string; youtubeId?: string }>(lists: T[][], exclude?: Iterable<string>): T[] {
  const seen = new Set<string>(exclude || []);
  const out: T[] = [];
  for (const list of lists) {
    for (const video of list || []) {
      const key = videoKey(video);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(video);
    }
  }
  return out;
}

/**
 * Relevance score for a recommendation given the video currently being
 * watched. Same channel first, then overlapping title keywords, then category.
 */
export function relevanceScore(video: Video, context: { channelId?: string; channelTitle?: string; title?: string; category?: string }): number {
  let score = 0;
  if (context.channelId && video.channelId === context.channelId) score += 60;
  else if (context.channelTitle && video.channelTitle === context.channelTitle) score += 50;
  if (context.category && video.category === context.category) score += 10;

  if (context.title) {
    const words = context.title.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const haystack = `${video.title} ${(video.tags || []).join(' ')}`.toLowerCase();
    for (const word of words) if (haystack.includes(word)) score += 8;
  }
  return score;
}
