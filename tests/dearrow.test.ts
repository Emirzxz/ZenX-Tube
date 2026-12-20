import { describe, it, expect } from 'vitest';
import { DeArrowService, extractCleanYouTubeId, DEFAULT_DEARROW_SETTINGS } from '@/lib/dearrow';
import type { DeArrowBranding } from '@/types';

describe('extractCleanYouTubeId', () => {
  it('strips the yt- prefix', () => {
    expect(extractCleanYouTubeId('yt-dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('keeps v- prefixed local ids intact', () => {
    expect(extractCleanYouTubeId('v-123456')).toBe('v-123456');
  });

  it('extracts the id from watch, shorts and youtu.be URLs', () => {
    expect(extractCleanYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractCleanYouTubeId('https://youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractCleanYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('returns an empty string for empty input', () => {
    expect(extractCleanYouTubeId('')).toBe('');
  });
});

describe('DeArrowService selection', () => {
  const branding: DeArrowBranding = {
    titles: [
      { UUID: 't1', title: 'Original', original: true, votes: 100, locked: false },
      { UUID: 't2', title: 'Popular community title', original: false, votes: 10, locked: false },
      { UUID: 't3', title: 'Locked title', original: false, votes: 1, locked: true },
    ],
    thumbnails: [
      { UUID: 'th1', timestamp: 5, original: true, votes: 50, locked: false },
      { UUID: 'th2', timestamp: 12, original: false, votes: 9, locked: false },
      { UUID: 'th3', timestamp: 30, original: false, votes: 2, locked: true },
    ],
  };

  it('prefers locked titles, then highest votes', () => {
    expect(DeArrowService.selectBestTitle(branding, 'Fallback')).toBe('Locked title');
  });

  it('falls back to the original title when nothing is available', () => {
    expect(DeArrowService.selectBestTitle(null, 'Fallback')).toBe('Fallback');
    expect(DeArrowService.selectBestTitle({ titles: [], thumbnails: [] }, 'Fallback')).toBe('Fallback');
  });

  it('builds the thumbnail URL for the best candidate', () => {
    const url = DeArrowService.selectBestThumbnailUrl('dQw4w9WgXcQ', branding, 'fallback.jpg');
    expect(url).toContain('dearrow-thumb.ajay.app');
    expect(url).toContain('videoID=dQw4w9WgXcQ');
    expect(url).toContain('time=30');
  });

  it('returns the fallback thumbnail when there is no data', () => {
    expect(DeArrowService.selectBestThumbnailUrl('dQw4w9WgXcQ', null, 'fallback.jpg')).toBe('fallback.jpg');
  });

  it('is disabled by default (opt-in feature)', () => {
    expect(DEFAULT_DEARROW_SETTINGS.enabled).toBe(false);
  });
});
