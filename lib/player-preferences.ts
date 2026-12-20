/**
 * ZenX Tube — Player preferences.
 *
 * Small, dependency-free persistence helpers for player toggles that should
 * survive reloads (autoplay-next). Values live in localStorage and fall back
 * to safe defaults when storage is unavailable (private mode, Android WebView
 * with storage disabled, etc.).
 */

const AUTOPLAY_KEY = 'zenx_autoplay_next';

export const DEFAULT_AUTOPLAY_NEXT = true;

export function getAutoplayNext(): boolean {
  if (typeof window === 'undefined') return DEFAULT_AUTOPLAY_NEXT;
  try {
    const raw = window.localStorage.getItem(AUTOPLAY_KEY);
    if (raw === null) return DEFAULT_AUTOPLAY_NEXT;
    return raw === 'true';
  } catch {
    return DEFAULT_AUTOPLAY_NEXT;
  }
}

export function setAutoplayNext(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTOPLAY_KEY, String(value));
  } catch {
    /* storage unavailable — keep the in-memory state only */
  }
}
