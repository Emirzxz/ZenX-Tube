/**
 * Global test setup: browser API polyfills for the jsdom environment.
 */
import 'fake-indexeddb/auto';

// jsdom (combined with newer Node) does not always expose Storage objects,
// and Node's experimental global localStorage is unavailable without a CLI
// flag. The app only uses them as plain key/value stores, so provide a
// spec-compatible in-memory implementation.
class MemoryStorage implements Storage {
  private map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(String(key), String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

if (typeof window !== 'undefined' && !window.localStorage) {
  for (const key of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: new MemoryStorage(),
    });
  }
}

// jsdom does not implement matchMedia; several components read it.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}
