/**
 * ZenX Tube — Persistent playback position.
 *
 * Stores the last watched position (and duration) for each video in
 * localStorage so users can resume exactly where they left off across
 * sessions and page reloads. Kept intentionally tiny and dependency-free.
 */

const STORAGE_KEY = 'zenx_playback_positions';
const MAX_ENTRIES = 200;

interface SavedPosition {
  /** Position in seconds. */
  t: number;
  /** Duration in seconds (best-effort, used for progress bars). */
  d: number;
}

type PositionMap = Record<string, SavedPosition>;

const safeRead = (): PositionMap => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PositionMap) : {};
  } catch {
    return {};
  }
};

const safeWrite = (map: PositionMap): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* storage might be full or unavailable — fail silently */
  }
};

/** Get the saved position for a video, or null when unknown/zero. */
export const getPlaybackPosition = (videoId: string): SavedPosition | null => {
  if (!videoId) return null;
  const map = safeRead();
  const entry = map[videoId];
  if (!entry || typeof entry.t !== 'number' || entry.t <= 0) return null;
  return { t: Math.floor(entry.t), d: Math.floor(entry.d || 0) };
};

/** Save the current playback position for a video. */
export const setPlaybackPosition = (
  videoId: string,
  seconds: number,
  duration?: number
): void => {
  if (!videoId || typeof seconds !== 'number' || seconds <= 0) return;
  const map = safeRead();
  map[videoId] = {
    t: Math.floor(seconds),
    d: Math.floor(duration || 0),
  };
  const keys = Object.keys(map);
  if (keys.length > MAX_ENTRIES) {
    // Trim the least-recently-watched entries (sorted by position).
    keys.sort((a, b) => map[a].t - map[b].t);
    keys.slice(0, keys.length - MAX_ENTRIES).forEach((k) => delete map[k]);
  }
  safeWrite(map);
};

/** Remove the saved position for a video (e.g. when rewatching from start). */
export const clearPlaybackPosition = (videoId: string): void => {
  if (!videoId) return;
  const map = safeRead();
  delete map[videoId];
  safeWrite(map);
};

/** Clear every saved playback position. */
export const clearAllPlaybackPositions = (): void => {
  safeWrite({});
};

/** Format seconds as m:ss. */
export const formatPosition = (secs: number): string => {
  if (!secs || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};
