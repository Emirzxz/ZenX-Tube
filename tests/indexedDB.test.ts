import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getStoredItem, setStoredItem } from '@/lib/indexedDB';

describe('indexedDB storage wrapper', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('returns the default for a missing key', async () => {
    const value = await getStoredItem<string[]>('missing-key', []);
    expect(value).toEqual([]);
  });

  it('persists and reads back an object', async () => {
    const payload = { name: 'ZenX', items: [1, 2, 3], nested: { ok: true } };
    await setStoredItem('test-object', payload);
    const read = await getStoredItem('test-object', null);
    expect(read).toEqual(payload);
  });

  it('mirrors writes to localStorage as a backup', async () => {
    await setStoredItem('mirror-key', ['a', 'b']);
    expect(JSON.parse(localStorage.getItem('zenx_mirror-key') || 'null')).toEqual(['a', 'b']);
  });

  describe('when IndexedDB is unavailable', () => {
    const withIndexedDBRemoved = async (fn: () => Promise<void>) => {
      const originalIndexedDB = globalThis.indexedDB;
      Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
      // Fresh module instance: the wrapper caches the opened DB singleton.
      vi.resetModules();
      try {
        await fn();
      } finally {
        Object.defineProperty(globalThis, 'indexedDB', {
          configurable: true,
          value: originalIndexedDB,
        });
        vi.resetModules();
      }
    };

    it('falls back to localStorage for reads', async () => {
      localStorage.setItem('zenx_fallback-key', JSON.stringify({ from: 'local' }));
      await withIndexedDBRemoved(async () => {
        const { getStoredItem: freshGet } = await import('@/lib/indexedDB');
        expect(await freshGet('fallback-key', null)).toEqual({ from: 'local' });
      });
    });

    it('does not throw for writes and still saves to localStorage', async () => {
      await withIndexedDBRemoved(async () => {
        const { setStoredItem: freshSet } = await import('@/lib/indexedDB');
        await expect(freshSet('blocked-key', 42)).resolves.toBeUndefined();
        expect(localStorage.getItem('zenx_blocked-key')).toBe('42');
      });
    });
  });
});
