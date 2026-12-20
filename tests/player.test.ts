import { describe, it, expect, beforeEach } from 'vitest';
import { getAutoplayNext, setAutoplayNext, DEFAULT_AUTOPLAY_NEXT } from '@/lib/player-preferences';
import { loadYouTubeIframeAPI } from '@/lib/youtube-player-api';

describe('player preferences', () => {
  beforeEach(() => localStorage.clear());

  it('defaults to autoplay enabled', () => {
    expect(getAutoplayNext()).toBe(DEFAULT_AUTOPLAY_NEXT);
    expect(DEFAULT_AUTOPLAY_NEXT).toBe(true);
  });

  it('persists the autoplay-next toggle', () => {
    setAutoplayNext(false);
    expect(getAutoplayNext()).toBe(false);
    setAutoplayNext(true);
    expect(getAutoplayNext()).toBe(true);
  });

  it('ignores corrupted storage values', () => {
    localStorage.setItem('zenx_autoplay_next', 'garbage');
    expect(getAutoplayNext()).toBe(false); // anything but "true" is off
  });
});

describe('YouTube IFrame API loader', () => {
  it('resolves immediately when the API is already present', async () => {
    const fakePlayer = class {};
    (window as any).YT = { Player: fakePlayer };
    try {
      const YT = await loadYouTubeIframeAPI();
      expect(YT.Player).toBe(fakePlayer);
    } finally {
      delete (window as any).YT;
    }
  });

  it('injects the script exactly once for concurrent callers', async () => {
    delete (window as any).YT;
    document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]').forEach((s) => s.remove());

    const p1 = loadYouTubeIframeAPI();
    const p2 = loadYouTubeIframeAPI();

    const scripts = document.querySelectorAll('script[src="https://www.youtube.com/iframe_api"]');
    expect(scripts.length).toBe(1);

    // Simulate the API becoming ready and chains the previous callback.
    (window as any).YT = { Player: class {} };
    const cb = window.onYouTubeIframeAPIReady;
    cb?.();

    const [yt1, yt2] = await Promise.all([p1, p2]);
    expect(yt1).toBe(yt2);
    delete (window as any).YT;
  });
});
