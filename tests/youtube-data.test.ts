import { describe, it, expect } from 'vitest';
import { parseYouTubeViews, formatCompactViews, formatExactViews } from '@/lib/youtube-views';
import { isFreshAndHotVideo, filterFreshVideos } from '@/lib/video-freshness';

describe('parseYouTubeViews', () => {
  it('parses English compact counts', () => {
    expect(parseYouTubeViews('1.2M views')).toBe(1_200_000);
    expect(parseYouTubeViews('850K views')).toBe(850_000);
    expect(parseYouTubeViews('1.4B views')).toBe(1_400_000_000);
  });

  it('parses Indonesian counts', () => {
    expect(parseYouTubeViews('1,2 jt x ditonton')).toBe(1_200_000);
    expect(parseYouTubeViews('850 rb x ditonton')).toBe(850_000);
    expect(parseYouTubeViews('2,5 Miliar kali ditonton')).toBe(2_500_000_000);
  });

  it('parses full grouped numbers', () => {
    expect(parseYouTubeViews('1.234.567 x ditonton')).toBe(1_234_567);
    expect(parseYouTubeViews('89,450 views')).toBe(89_450);
  });

  it('accepts plain numbers and runs objects', () => {
    expect(parseYouTubeViews(1234)).toBe(1234);
    expect(parseYouTubeViews({ runs: [{ text: '12K' }, { text: ' views' }] })).toBe(12_000);
    expect(parseYouTubeViews({ simpleText: '45 views' })).toBe(45);
  });

  it('uses the short text and fallback when needed', () => {
    expect(parseYouTubeViews(null, { simpleText: '7K views' })).toBe(7000);
    expect(parseYouTubeViews(null, null, 999)).toBe(999);
  });
});

describe('format helpers', () => {
  it('formats compact views', () => {
    expect(formatCompactViews(0)).toBe('0');
    expect(formatCompactViews(999)).toBe('999');
    expect(formatCompactViews(12_500)).toBe('13K');
    expect(formatCompactViews(1_500_000)).toBe('1.5M');
    expect(formatCompactViews(2_000_000_000)).toBe('2B');
  });

  it('formats exact views without throwing on bad input', () => {
    expect(formatExactViews(0)).toBe('0');
    expect(formatExactViews(NaN)).toBe('0');
    expect(formatExactViews(1234)).toMatch(/1.234|1,234/);
  });
});

describe('video freshness', () => {
  it('rejects videos from years ago', () => {
    expect(isFreshAndHotVideo({ uploadedAt: '2 years ago' })).toBe(false);
    expect(isFreshAndHotVideo({ uploadedAt: '3 tahun lalu' })).toBe(false);
  });

  it('rejects videos older than a month', () => {
    expect(isFreshAndHotVideo({ uploadedAt: '5 bulan lalu' })).toBe(false);
    expect(isFreshAndHotVideo({ uploadedAt: '3 months ago' })).toBe(false);
  });

  it('keeps recent videos', () => {
    expect(isFreshAndHotVideo({ uploadedAt: '2 days ago' })).toBe(true);
    expect(isFreshAndHotVideo({ uploadedAt: '1 minggu yang lalu' })).toBe(true);
    expect(isFreshAndHotVideo({ uploadedAt: '1 month ago' })).toBe(true);
  });

  it('filters an array and tolerates invalid input', () => {
    const list = [
      { uploadedAt: '2 years ago' },
      { uploadedAt: '3 days ago' },
      { uploadedAt: '5 bulan lalu' },
    ];
    expect(filterFreshVideos(list)).toEqual([{ uploadedAt: '3 days ago' }]);
    expect(filterFreshVideos(undefined as never)).toEqual([]);
  });
});
