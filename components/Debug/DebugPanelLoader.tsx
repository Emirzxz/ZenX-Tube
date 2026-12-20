'use client';

import dynamic from 'next/dynamic';

// Loaded lazily and only in development. `process.env.NODE_ENV` is inlined by
// the bundler, so in production the dynamic import below is dead code and the
// debug panel is not shipped at all.
const DebugPanel = dynamic(() => import('./DebugPanel').then((mod) => mod.DebugPanel), { ssr: false });

export const DebugPanelLoader: React.FC = () => {
  if (process.env.NODE_ENV === 'production') return null;
  return <DebugPanel />;
};
