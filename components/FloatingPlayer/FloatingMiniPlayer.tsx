'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useApp } from '@/context/AppContext';
import { Play, Pause, X, Maximize2 } from 'lucide-react';
import { useDeArrow } from '@/hooks/useDeArrow';
import { loadYouTubeIframeAPI } from '@/lib/youtube-player-api';
import { getPlaybackPosition } from '@/lib/playback-position';

/**
 * Floating mini-player shown while browsing away from the watch page.
 *
 * Playback continues in a small youtube-nocookie iframe driven through the
 * IFrame API, so play/pause and the progress bar reflect the real player
 * instead of a simulated timer. The iframe is rendered once and never
 * unmounted by play-state changes (it is only hidden behind the thumbnail
 * overlay while paused), so toggling play/pause never restarts the video.
 */
export const FloatingMiniPlayer: React.FC = () => {
  const {
    activeVideo,
    currentView,
    isMiniPlayerDismissed,
    dismissMiniPlayer,
    restoreWatchPage,
    isPlayerPlaying,
    togglePlayerPlay,
    playerCurrentTime,
    setPlayerCurrentTime,
    playerDuration,
  } = useApp();

  const { title: displayTitle, thumbnailUrl: displayThumbnail } = useDeArrow(activeVideo);
  const [isHovered, setIsHovered] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const playerRef = useRef<any>(null);
  const boundRef = useRef(false);
  const pollerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Latest play state for the player-ready callback (registered once).
  const isPlayerPlayingRef = useRef(isPlayerPlaying);
  useEffect(() => {
    isPlayerPlayingRef.current = isPlayerPlaying;
  }, [isPlayerPlaying]);

  const isVisible = Boolean(activeVideo) && currentView !== 'watch' && !isMiniPlayerDismissed;

  // The iframe start offset must be stable while visible (changing it reloads
  // the iframe), yet reflect where playback actually was when the mini-player
  // appears. The persisted position (written every ~5s by the watch player)
  // is exactly that: it only changes while the watch page is active, and it
  // is re-read whenever the video changes.
  const startSec = useMemo(
    () => (activeVideo ? getPlaybackPosition(activeVideo.youtubeId)?.t ?? 0 : 0),
    [activeVideo]
  );

  // Latest context time for the onReady seek (reads refs only in callbacks).
  const currentTimeRef = useRef(playerCurrentTime);
  useEffect(() => {
    currentTimeRef.current = playerCurrentTime;
  }, [playerCurrentTime]);

  const staticEmbedSrc = activeVideo
    ? `https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?autoplay=1&mute=0&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1&start=${startSec}&origin=${typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : ''}`
    : '';

  const stopPolling = useCallback(() => {
    if (pollerRef.current) {
      clearInterval(pollerRef.current);
      pollerRef.current = null;
    }
  }, []);

  // Bind the IFrame API to the mini iframe (unique DOM id per instance).
  useEffect(() => {
    if (!isVisible || !activeVideo) return;
    let cancelled = false;

    const bind = async () => {
      const iframe = document.getElementById('zenx-mini-iframe-player');
      if (!iframe || boundRef.current) return;
      try {
        const YT = await loadYouTubeIframeAPI();
        if (cancelled || boundRef.current || !document.getElementById('zenx-mini-iframe-player')) return;
        boundRef.current = true;

        playerRef.current = new YT.Player('zenx-mini-iframe-player', {
          events: {
            onReady: (event: any) => {
              try {
                // Seek to the exact live position: the persisted start may be
                // a few seconds behind (it is saved every ~5s), while the
                // context holds the exact time captured on unmount.
                const target = Math.max(startSec, Math.floor(currentTimeRef.current || 0));
                if (target > 0) event.target.seekTo(target, true);
                // Apply the current play/pause state (the embed autoplays).
                if (!isPlayerPlayingRef.current && typeof event.target.pauseVideo === 'function') {
                  event.target.pauseVideo();
                }
              } catch {}
            },
          },
        });
      } catch {
        /* raw iframe keeps playing with its own controls */
      }
    };

    bind();

    return () => {
      cancelled = true;
    };
  }, [isVisible, activeVideo, startSec]);

  // Poll the real player time while visible so the progress bar and the
  // global resume position stay accurate.
  useEffect(() => {
    if (!isVisible) {
      stopPolling();
      return;
    }

    pollerRef.current = setInterval(() => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      try {
        const t = player.getCurrentTime();
        if (typeof t === 'number' && !isNaN(t)) {
          setPlayerCurrentTime(t);
        }
      } catch {}
    }, 1000);

    return stopPolling;
  }, [isVisible, setPlayerCurrentTime, stopPolling]);

  // Reflect the global play/pause toggle into the real player.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    try {
      if (isPlayerPlaying && typeof player.playVideo === 'function') player.playVideo();
      if (!isPlayerPlaying && typeof player.pauseVideo === 'function') player.pauseVideo();
    } catch {}
  }, [isPlayerPlaying]);

  // Cleanup when the mini-player unmounts (expanded back to watch page).
  useEffect(() => {
    return () => {
      stopPolling();
      boundRef.current = false;
      playerRef.current = null;
    };
  }, [stopPolling]);

  if (!isVisible || !activeVideo) {
    return null;
  }

  const calculatedProgress =
    playerDuration > 0 ? Math.min(100, Math.max(0, (playerCurrentTime / playerDuration) * 100)) : 0;

  return (
    <div
      id="floating-miniplayer-container"
      className="fixed bottom-16 sm:bottom-6 right-3 sm:right-6 z-40 w-52 sm:w-72 md:w-80 aspect-video rounded-2xl overflow-hidden shadow-2xl bg-black border border-white/20 dark:border-[#333333] transition-all duration-200 group select-none hover:shadow-red-500/10 hover:scale-[1.02] max-sm:bottom-safe-nav"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="region"
      aria-label="Floating video player"
    >
      <div className="w-full h-full relative">
        {/* The iframe stays mounted for the lifetime of the mini-player. */}
        <iframe
          ref={iframeRef}
          id="zenx-mini-iframe-player"
          src={staticEmbedSrc}
          title={displayTitle || activeVideo.title}
          className={`w-full h-full border-0 ${isPlayerPlaying ? '' : 'invisible'}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        />

        {/* Paused overlay: thumbnail preview over the (kept-alive) iframe */}
        {!isPlayerPlaying && (
          <div
            className="absolute inset-0 cursor-pointer z-[1]"
            onClick={restoreWatchPage}
            title="Tap to expand video"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayThumbnail || activeVideo.thumbnailUrl}
              alt={displayTitle || activeVideo.title}
              className="w-full h-full object-cover brightness-75"
              loading="lazy"
              onError={(e) => {
                const target = e.currentTarget;
                if (target.src !== activeVideo.thumbnailUrl && activeVideo.thumbnailUrl) {
                  target.src = activeVideo.thumbnailUrl;
                } else if (activeVideo.youtubeId && !target.src.includes('hqdefault')) {
                  target.src = `https://i.ytimg.com/vi/${activeVideo.youtubeId}/hqdefault.jpg`;
                }
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-xl">
                <Play className="w-5 h-5 fill-white translate-x-0.5" />
              </div>
            </div>
          </div>
        )}

        {/* Top Floating Action Controls */}
        <div
          className={`absolute top-2 left-2 right-2 flex items-center justify-between z-10 transition-opacity duration-150 ${
            isHovered ? 'opacity-100' : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {/* Play / Pause Toggle Button */}
          <button
            id="floating-player-play-btn"
            onClick={(e) => {
              e.stopPropagation();
              togglePlayerPlay();
            }}
            aria-label={isPlayerPlaying ? 'Pause video' : 'Play video'}
            className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 backdrop-blur-md text-white flex items-center justify-center transition-transform active:scale-90 border border-white/20 shadow-md"
          >
            {isPlayerPlaying ? (
              <Pause className="w-4 h-4 fill-white text-white" />
            ) : (
              <Play className="w-4 h-4 fill-white text-white translate-x-0.5" />
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {/* Expand / Maximize button */}
            <button
              id="floating-player-maximize-btn"
              onClick={(e) => {
                e.stopPropagation();
                restoreWatchPage();
              }}
              aria-label="Maximize player"
              className="w-8 h-8 rounded-full bg-black/70 hover:bg-black/90 backdrop-blur-md text-white flex items-center justify-center transition-transform active:scale-90 border border-white/20 shadow-md"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {/* Close / Dismiss Button */}
            <button
              id="floating-player-close-btn"
              onClick={(e) => {
                e.stopPropagation();
                dismissMiniPlayer();
              }}
              aria-label="Close floating player"
              className="w-8 h-8 rounded-full bg-black/70 hover:bg-red-600/90 backdrop-blur-md text-white flex items-center justify-center transition-transform active:scale-90 border border-white/20 shadow-md"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Title & Channel Banner */}
        <div className="absolute inset-x-0 bottom-0 pt-6 pb-2 px-2.5 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none z-[2]">
          <p
            className="text-white text-xs font-semibold line-clamp-1 drop-shadow-sm"
            title={displayTitle || activeVideo.title}
          >
            {displayTitle || activeVideo.title}
          </p>
          <p className="text-gray-300 text-[10px] truncate drop-shadow-sm mt-0.5">
            {activeVideo.channelTitle}
          </p>
        </div>

        {/* Red Progress Bar at the very bottom */}
        <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20 z-[2]">
          <div
            className="h-full bg-red-600 transition-[width] duration-500"
            style={{ width: `${calculatedProgress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
