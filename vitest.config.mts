import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname),
    },
  },
  test: {
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        // localStorage/sessionStorage require a real origin in jsdom.
        url: 'http://localhost/',
      },
    },
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    setupFiles: ['tests/setup.ts'],
    // API route tests spin up their own fetch mocks; keep them isolated.
    restoreMocks: true,
  },
});
