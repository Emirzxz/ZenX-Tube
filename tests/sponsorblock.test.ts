import { describe, it, expect } from 'vitest';
import { SponsorBlockService, DEFAULT_SPONSORBLOCK_SETTINGS, CATEGORY_LABELS } from '@/lib/sponsorblock';
import type { SponsorSegment, SponsorBlockSettings } from '@/types';

const makeSegment = (over: Partial<SponsorSegment> = {}): SponsorSegment => ({
  category: 'sponsor',
  actionType: 'skip',
  segment: [10, 20],
  UUID: 'uuid-1',
  ...over,
});

const settings = (over: Partial<Omit<SponsorBlockSettings, 'categories'>> & { categories?: Partial<SponsorBlockSettings['categories']> } = {}): SponsorBlockSettings => ({
  ...DEFAULT_SPONSORBLOCK_SETTINGS,
  ...over,
  categories: { ...DEFAULT_SPONSORBLOCK_SETTINGS.categories, ...(over.categories || {}) },
});

describe('SponsorBlockService.shouldSkip', () => {
  it('skips a segment the playhead is inside', () => {
    const result = SponsorBlockService.shouldSkip(15, [makeSegment()], settings());
    expect(result?.UUID).toBe('uuid-1');
  });

  it('does not skip before or after the segment', () => {
    expect(SponsorBlockService.shouldSkip(5, [makeSegment()], settings())).toBeNull();
    expect(SponsorBlockService.shouldSkip(25, [makeSegment()], settings())).toBeNull();
  });

  it('respects disabled categories', () => {
    const s = settings({ categories: { sponsor: false } });
    expect(SponsorBlockService.shouldSkip(15, [makeSegment()], s)).toBeNull();
  });

  it('respects the global enabled / autoSkip flags', () => {
    expect(SponsorBlockService.shouldSkip(15, [makeSegment()], settings({ enabled: false }))).toBeNull();
    expect(SponsorBlockService.shouldSkip(15, [makeSegment()], settings({ autoSkip: false }))).toBeNull();
  });

  it('does not re-skip the same segment once past it', () => {
    const seg = makeSegment();
    expect(SponsorBlockService.shouldSkip(19.9, [seg], settings(), 'uuid-1')).toBeNull();
  });

  it('ignores malformed segments', () => {
    const bad = { ...makeSegment(), segment: undefined } as unknown as SponsorSegment;
    expect(SponsorBlockService.shouldSkip(15, [bad], settings())).toBeNull();
  });

  it('handles an empty segment list', () => {
    expect(SponsorBlockService.shouldSkip(15, [], settings())).toBeNull();
  });
});

describe('SponsorBlock category labels', () => {
  it('exposes a label and color for every default category', () => {
    for (const category of Object.keys(DEFAULT_SPONSORBLOCK_SETTINGS.categories)) {
      const info = CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS];
      expect(info).toBeDefined();
      expect(info.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('falls back to the raw category for unknown labels', () => {
    expect(SponsorBlockService.getCategoryLabel('mystery' as never)).toBe('mystery');
  });
});
