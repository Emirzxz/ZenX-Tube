import { describe, it, expect, beforeEach } from 'vitest';
import {
  getPlaybackPosition,
  setPlaybackPosition,
  clearPlaybackPosition,
  clearAllPlaybackPositions,
  formatPosition,
} from '@/lib/playback-position';

const STORAGE_KEY = 'zenx_playback_positions';

describe('playback-position', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns null for an unknown video', () => {
    expect(getPlaybackPosition('abc12345678')).toBeNull();
  });

  it('round-trips a saved position', () => {
    setPlaybackPosition('abc12345678', 42.7, 300.9);
    const saved = getPlaybackPosition('abc12345678');
    expect(saved).toEqual({ t: 42, d: 300 });
  });

  it('ignores non-positive positions', () => {
    setPlaybackPosition('abc12345678', 0);
    setPlaybackPosition('abc12345678', -5);
    expect(getPlaybackPosition('abc12345678')).toBeNull();
  });

  it('clears a single entry without touching others', () => {
    setPlaybackPosition('vid-1-aaaaaaaaa', 10);
    setPlaybackPosition('vid-2-bbbbbbbbb', 20);
    clearPlaybackPosition('vid-1-aaaaaaaaa');
    expect(getPlaybackPosition('vid-1-aaaaaaaaa')).toBeNull();
    expect(getPlaybackPosition('vid-2-bbbbbbbbb')?.t).toBe(20);
  });

  it('clears all entries', () => {
    setPlaybackPosition('vid-1-aaaaaaaaa', 10);
    clearAllPlaybackPositions();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')).toEqual({});
  });

  it('trims the oldest entries beyond the 200 cap', () => {
    for (let i = 0; i < 205; i++) {
      // Higher index = higher position, so the first entries are the oldest.
      setPlaybackPosition(`video-${String(i).padStart(5, '0')}`, i + 1);
    }
    const map = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    expect(Object.keys(map).length).toBe(200);
    expect(map['video-00000']).toBeUndefined();
    expect(map['video-00204']).toBeDefined();
  });

  it('survives corrupted storage', () => {
    localStorage.setItem(STORAGE_KEY, '{not-json');
    expect(getPlaybackPosition('anything')).toBeNull();
    setPlaybackPosition('abc12345678', 5);
    expect(getPlaybackPosition('abc12345678')?.t).toBe(5);
  });

  it('formats positions as m:ss', () => {
    expect(formatPosition(0)).toBe('0:00');
    expect(formatPosition(65)).toBe('1:05');
    expect(formatPosition(-3)).toBe('0:00');
  });
});
