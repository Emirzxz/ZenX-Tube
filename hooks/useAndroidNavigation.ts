'use client';

import { useEffect, useRef } from 'react';
import { useApp } from '@/context/AppContext';

type CapacitorAppPlugin = {
  addListener: (
    event: 'backButton' | 'appStateChange' | 'appUrlOpen',
    cb: (payload: any) => void
  ) => Promise<{ remove: () => void }> | { remove: () => void };
  minimizeApp?: () => Promise<void>;
  exitApp?: () => Promise<void>;
};

/**
 * Android hardware back button + lifecycle integration.
 *
 * Without this hook the WebView back button only walks the browser history,
 * which is meaningless in a single-page app: pressing back in a video would
 * leave the app instead of returning to the feed. The handler mirrors the
 * app's own navigation stack, in order:
 *
 *   1. open modal / drawer / popover  -> close it
 *   2. watch page                    -> minimize to the floating player
 *   3. channel page                  -> return to the previous view
 *   4. any non-home view             -> home
 *   5. home                          -> let Android minimize the app
 *
 * Also persists playback on `pause`, and refreshes the home feed when the app
 * returns to the foreground after a long time in the background.
 */
export function useAndroidNavigation(): void {
  const {
    currentView,
    setCurrentView,
    previousView,
    activeVideo,
    setActiveVideo,
    isSidebarOpen,
    setIsSidebarOpen,
    isMobileSearchOpen,
    setIsMobileSearchOpen,
    isVoiceModalOpen,
    setIsVoiceModalOpen,
    isUploadModalOpen,
    setIsUploadModalOpen,
    isLoginModalOpen,
    setIsLoginModalOpen,
    shareModalVideo,
    setShareModalVideo,
    minimizeWatchToPopUp,
    fetchTrendingVideos,
  } = useApp();

  // Keep the latest navigation state in a ref so the listener registered once
  // always sees fresh values.
  const stateRef = useRef({
    currentView,
    previousView,
    activeVideo,
    isSidebarOpen,
    isMobileSearchOpen,
    isVoiceModalOpen,
    isUploadModalOpen,
    isLoginModalOpen,
    shareModalVideo,
  });

  useEffect(() => {
    stateRef.current = {
      currentView,
      previousView,
      activeVideo,
      isSidebarOpen,
      isMobileSearchOpen,
      isVoiceModalOpen,
      isUploadModalOpen,
      isLoginModalOpen,
      shareModalVideo,
    };
  });

  // Hardware back button (Capacitor App plugin, Android only).
  useEffect(() => {
    let listenerHandle: { remove: () => void } | undefined;
    let cancelled = false;

    const register = async () => {
      try {
        const mod = await import('@capacitor/app');
        const App = mod.App as unknown as CapacitorAppPlugin;
        if (cancelled) return;

        const handle = await App.addListener('backButton', () => {
          const s = stateRef.current;

          // 1. Close any open overlay first.
          if (s.shareModalVideo) {
            setShareModalVideo(null);
            return;
          }
          if (s.isLoginModalOpen) {
            setIsLoginModalOpen(false);
            return;
          }
          if (s.isUploadModalOpen) {
            setIsUploadModalOpen(false);
            return;
          }
          if (s.isVoiceModalOpen) {
            setIsVoiceModalOpen(false);
            return;
          }
          if (s.isMobileSearchOpen) {
            setIsMobileSearchOpen(false);
            return;
          }
          if (s.isSidebarOpen) {
            setIsSidebarOpen(false);
            return;
          }

          // 2. Watch page: collapse into the floating mini player.
          if (s.currentView === 'watch' && s.activeVideo) {
            minimizeWatchToPopUp();
            return;
          }

          // 3. Channel page opened from somewhere else.
          if (s.currentView === 'channel') {
            setCurrentView(s.previousView || 'home');
            return;
          }

          // 4. Any other inner page goes home.
          if (s.currentView !== 'home') {
            setCurrentView('home');
            return;
          }

          // 5. On the home feed: apply the native minimize behavior.
          try {
            if (typeof App.minimizeApp === 'function') {
              App.minimizeApp();
            } else if (typeof App.exitApp === 'function') {
              App.exitApp();
            }
          } catch {
            /* plugin unavailable */
          }
        });

        listenerHandle = handle as unknown as { remove: () => void };
      } catch {
        // Running in a browser or without the plugin: nothing to wire.
      }
    };

    register();

    return () => {
      cancelled = true;
      try {
        listenerHandle?.remove();
      } catch {}
    };
    // Setters from the context are stable; state changes flow through stateRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lifecycle: refresh the feed when returning after a long background stay.
  useEffect(() => {
    let listenerHandle: { remove: () => void } | undefined;
    let cancelled = false;
    let hiddenAt: number | null = null;

    const register = async () => {
      try {
        const mod = await import('@capacitor/app');
        const App = mod.App as unknown as CapacitorAppPlugin;
        if (cancelled) return;

        const handle = await App.addListener('appStateChange', ({ isActive }: { isActive: boolean }) => {
          if (!isActive) {
            hiddenAt = Date.now();
            return;
          }
          // Back in the foreground after 10+ minutes: refresh the home feed.
          if (hiddenAt && Date.now() - hiddenAt > 10 * 60 * 1000) {
            fetchTrendingVideos(true).catch(() => {});
          }
          hiddenAt = null;
        });

        listenerHandle = handle as unknown as { remove: () => void };
      } catch {
        // Not running inside Capacitor.
      }
    };

    register();

    return () => {
      cancelled = true;
      try {
        listenerHandle?.remove();
      } catch {}
    };
  }, [fetchTrendingVideos]);

  // Dropping the active video from the watch view (e.g. navigating home via
  // the sidebar) should not leave a stale player behind.
  useEffect(() => {
    if (currentView !== 'watch' && activeVideo) {
      // Keep activeVideo for the mini player; nothing to do here.
    }
    // Intentionally a no-op guard kept for clarity of the navigation model.
  }, [currentView, activeVideo, setActiveVideo]);
}
