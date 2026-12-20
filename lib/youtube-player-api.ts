/**
 * ZenX Tube — Shared YouTube IFrame API loader.
 *
 * The official IFrame API script can only be loaded once per page, and the
 * global `onYouTubeIframeAPIReady` callback can only hold a single function.
 * Previously each player mount injected the script again and overwrote that
 * global callback, so a second mount could orphan the first player or bind the
 * API twice. This module centralizes loading: the script is injected at most
 * once and every consumer subscribes to a single promise that resolves when
 * `window.YT.Player` is available.
 */

type YTNamespace = {
  Player: new (element: HTMLElement | string, options?: Record<string, unknown>) => unknown;
  PlayerState?: Record<string, number>;
  [key: string]: unknown;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const IFRAME_API_SRC = 'https://www.youtube.com/iframe_api';

let apiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeIframeAPI(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requires a browser environment'));
  }

  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }

  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    // Chain with any callback the API itself (or another script) may have set,
    // instead of overwriting it.
    const previousCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      try {
        previousCallback?.();
      } catch {
        /* ignore errors from third-party callbacks */
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API loaded without a Player constructor'));
      }
    };

    // The script may already be in flight (e.g. injected by another component
    // before this module was imported): don't inject it twice.
    const alreadyInjected = Array.from(document.getElementsByTagName('script')).some(
      (s) => s.src === IFRAME_API_SRC
    );

    if (!alreadyInjected) {
      const tag = document.createElement('script');
      tag.src = IFRAME_API_SRC;
      tag.async = true;
      tag.onerror = () => {
        // Allow a retry on the next mount if the network request failed.
        apiPromise = null;
        reject(new Error('Failed to load the YouTube IFrame API script'));
      };
      document.head.appendChild(tag);
    }

    // Safety net: if the API never initializes (offline, blocked by an
    // extension), fail the promise so callers can fall back to the raw iframe.
    setTimeout(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        reject(new Error('Timed out waiting for the YouTube IFrame API'));
      }
    }, 12000);
  }).catch((err) => {
    apiPromise = null;
    throw err;
  });

  return apiPromise;
}
