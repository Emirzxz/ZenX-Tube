'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Bug, X, Trash2, ChevronDown, ChevronUp } from 'lucide-react';

/**
 * Development-only debug overlay.
 *
 * Shows live API request status (by wrapping window.fetch), the current
 * player/context state, and uncaught application errors. It is rendered only
 * when NODE_ENV is not "production", so it never ships in production builds,
 * and it intentionally reads nothing from the environment: no secrets or
 * server configuration can leak through it.
 */

type ApiEntry = {
  id: number;
  method: string;
  url: string;
  status: number | null;
  ok: boolean | null;
  durationMs: number | null;
  error?: string;
};

type AppError = {
  id: number;
  message: string;
  source: 'error' | 'rejection';
  at: number;
};

const MAX_ENTRIES = 20;
let nextId = 1;

const shortUrl = (url: string) => {
  try {
    const u = new URL(url, window.location.origin);
    return u.pathname + (u.search.length > 60 ? `${u.search.slice(0, 60)}…` : u.search);
  } catch {
    return url;
  }
};

const SectionHeader: React.FC<{
  title: string;
  open: boolean;
  toggle: () => void;
  count?: number;
}> = ({ title, open, toggle, count }) => (
  <button
    onClick={toggle}
    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400 hover:text-white cursor-pointer"
  >
    <span>
      {title}
      {typeof count === 'number' && count > 0 && <span className="ml-1.5 text-zenx-red">({count})</span>}
    </span>
    {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
  </button>
);

export const DebugPanel: React.FC = () => {
  const { currentView, activeVideo, isPlayerPlaying, playerCurrentTime, playerDuration } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [apiEntries, setApiEntries] = useState<ApiEntry[]>([]);
  const [errors, setErrors] = useState<AppError[]>([]);
  const [showApi, setShowApi] = useState(true);
  const [showPlayer, setShowPlayer] = useState(true);
  const [showErrors, setShowErrors] = useState(true);
  const originalFetch = useRef<typeof window.fetch | null>(null);

  const pushEntry = useCallback((entry: Omit<ApiEntry, 'id'>) => {
    setApiEntries((prev) => [{ ...entry, id: nextId++ }, ...prev].slice(0, MAX_ENTRIES));
  }, []);

  // Record every fetch made by the app (API routes and upstreams alike).
  useEffect(() => {
    if (typeof window === 'undefined' || originalFetch.current) return;
    const original = window.fetch.bind(window);
    originalFetch.current = original;

    window.fetch = async (input, init) => {
      const started = performance.now();
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : 'GET') || 'GET').toUpperCase();
      try {
        const res = await original(input as RequestInfo, init);
        pushEntry({
          method,
          url: shortUrl(url),
          status: res.status,
          ok: res.ok,
          durationMs: Math.round(performance.now() - started),
        });
        return res;
      } catch (err) {
        pushEntry({
          method,
          url: shortUrl(url),
          status: null,
          ok: false,
          durationMs: Math.round(performance.now() - started),
          error: err instanceof Error ? err.message : 'Network error',
        });
        throw err;
      }
    };

    return () => {
      if (originalFetch.current) {
        window.fetch = originalFetch.current;
        originalFetch.current = null;
      }
    };
  }, [pushEntry]);

  // Capture uncaught errors and unhandled promise rejections.
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      setErrors((prev) =>
        [{ id: nextId++, message: event.message || 'Unknown error', source: 'error' as const, at: Date.now() }, ...prev].slice(0, MAX_ENTRIES)
      );
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : JSON.stringify(reason);
      setErrors((prev) =>
        [{ id: nextId++, message: message || 'Unhandled rejection', source: 'rejection' as const, at: Date.now() }, ...prev].slice(0, MAX_ENTRIES)
      );
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed bottom-4 left-4 z-[9999] font-mono text-xs" data-testid="debug-panel">
      {isOpen && (
        <div className="mb-2 w-[min(420px,calc(100vw-2rem))] max-h-[60vh] overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950/95 text-gray-200 shadow-2xl backdrop-blur">
          <div className="sticky top-0 flex items-center justify-between border-b border-zinc-800 bg-zinc-950/95 px-3 py-2">
            <span className="font-semibold text-white">ZenX Debug</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setApiEntries([]);
                  setErrors([]);
                }}
                title="Clear"
                className="rounded p-1 text-gray-400 hover:text-white cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setIsOpen(false)} title="Close" className="rounded p-1 text-gray-400 hover:text-white cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <SectionHeader title="Player" open={showPlayer} toggle={() => setShowPlayer(!showPlayer)} />
          {showPlayer && (
            <div className="space-y-0.5 px-3 pb-2">
              <div>view: <span className="text-zenx-red">{currentView}</span></div>
              <div>video: <span className="text-gray-400">{activeVideo ? `${activeVideo.title} (${activeVideo.id})` : 'none'}</span></div>
              <div>state: <span className={isPlayerPlaying ? 'text-green-400' : 'text-gray-400'}>{isPlayerPlaying ? 'playing' : 'paused'}</span></div>
              <div>
                time: {formatTime(playerCurrentTime)} / {formatTime(playerDuration)}
              </div>
            </div>
          )}

          <SectionHeader title="API requests" open={showApi} toggle={() => setShowApi(!showApi)} count={apiEntries.filter((e) => e.ok === false).length} />
          {showApi && (
            <div className="space-y-1 px-3 pb-2">
              {apiEntries.length === 0 && <div className="text-gray-500">No requests yet.</div>}
              {apiEntries.map((entry) => (
                <div key={entry.id} className="flex items-start gap-1.5 border-b border-zinc-900 pb-1 last:border-0">
                  <span
                    className={`shrink-0 rounded px-1 text-[10px] font-bold ${
                      entry.ok === null ? 'bg-red-500/20 text-red-400' : entry.ok ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
                    }`}
                  >
                    {entry.status ?? 'ERR'}
                  </span>
                  <span className="shrink-0 text-gray-500">{entry.method}</span>
                  <span className="break-all text-gray-300" title={entry.url}>{entry.url}</span>
                  <span className="ml-auto shrink-0 text-gray-500">{entry.durationMs != null ? `${entry.durationMs}ms` : ''}</span>
                </div>
              ))}
            </div>
          )}

          <SectionHeader title="Errors" open={showErrors} toggle={() => setShowErrors(!showErrors)} count={errors.length} />
          {showErrors && (
            <div className="space-y-1 px-3 pb-3">
              {errors.length === 0 && <div className="text-gray-500">No errors captured.</div>}
              {errors.map((err) => (
                <div key={err.id} className="text-red-400">
                  <span className="text-gray-500">[{err.source}]</span> {err.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        onClick={() => setIsOpen((prev) => !prev)}
        title="Toggle debug panel"
        className="flex h-10 w-10 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900/90 text-zenx-red shadow-lg hover:bg-zinc-800 cursor-pointer"
      >
        <Bug className="h-4 w-4" />
      </button>
    </div>
  );
};
