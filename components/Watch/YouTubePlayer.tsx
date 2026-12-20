'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Video, SponsorSegment, SponsorBlockSettings } from '@/types';
import { SponsorBlockService, CATEGORY_LABELS } from '@/lib/sponsorblock';
import {
  getPlaybackPosition,
  setPlaybackPosition,
  clearPlaybackPosition,
} from '@/lib/playback-position';
import { loadYouTubeIframeAPI } from '@/lib/youtube-player-api';
import { useApp } from '@/context/AppContext';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Undo2,
  X,
  Zap,
  Play,
  ExternalLink,
  AlertTriangle,
  Loader2,
} from 'lucide-react';

interface YouTubePlayerProps {
  video: Video;
  settings: SponsorBlockSettings;
  onEnded?: () => void;
}

interface SkipNotice {
  id: string;
  category: string;
  categoryLabel: string;
  fromTime: number;
  toTime: number;
  segmentUUID: string;
}

/** Human readable copy for the IFrame API error codes. */
const PLAYER_ERRORS: Record<number, { title: string; message: string }> = {
  2: {
    title: 'Video tidak dapat diputar',
    message: 'Parameter video tidak valid. Coba muat ulang halaman.',
  },
  5: {
    title: 'Pemutar video bermasalah',
    message: 'Pemutar HTML5 mengalami error. Coba muat ulang halaman.',
  },
  100: {
    title: 'Video tidak tersedia',
    message: 'Video mungkin telah dihapus, disetel privat, atau dibatasi wilayah.',
  },
  101: {
    title: 'Video tidak dapat disematkan',
    message: 'Pemilik video melarang pemutaran di luar YouTube.',
  },
  150: {
    title: 'Video tidak dapat disematkan',
    message: 'Pemilik video melarang pemutaran di luar YouTube.',
  },
};

const DEFAULT_PLAYER_ERROR = {
  title: 'Video tidak dapat diputar',
  message: 'Terjadi kesalahan saat memuat video. Coba video lain atau muat ulang halaman.',
};

export const YouTubePlayer: React.FC<YouTubePlayerProps> = ({ video, settings, onEnded }) => {
  const {
    playerCurrentTime: globalCurrentTime,
    setPlayerCurrentTime: setGlobalCurrentTime,
    setPlayerDuration: setGlobalDuration,
    setIsPlayerPlaying: setGlobalIsPlaying,
    resumePosition,
  } = useApp();

  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const pollerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const boundRef = useRef<boolean>(false);
  const lastSkippedUUIDRef = useRef<string | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const globalCurrentTimeRef = useRef<number>(globalCurrentTime);
  useEffect(() => {
    globalCurrentTimeRef.current = globalCurrentTime;
  }, [globalCurrentTime]);

  // Resolve the start position once per mounted video (the component is keyed
  // by video id in WatchPage, so this never changes mid-playback). Preferring
  // the newer of the persisted position and the live global position keeps
  // resumes exact both across reloads and across watch <-> mini-player hops.
  // The initializer runs once; later global time changes go through the ref.
  const [startTime] = useState<number>(() => {
    const fallback = Math.max(0, Math.floor(globalCurrentTime || 0));
    if (!resumePosition) return fallback;
    try {
      const saved = getPlaybackPosition(video.youtubeId);
      if (saved && saved.t > 0) return Math.max(saved.t, fallback);
    } catch {
      /* storage unavailable */
    }
    return fallback;
  });

  const [segments, setSegments] = useState<SponsorSegment[]>([]);
  const [isLoadingSegments, setIsLoadingSegments] = useState<boolean>(false);
  const [activeNotice, setActiveNotice] = useState<SkipNotice | null>(null);
  const [playerDuration, setPlayerDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(true);
  const [isIframeLoaded, setIsIframeLoaded] = useState<boolean>(false);
  const [showPlayOverlay, setShowPlayOverlay] = useState<boolean>(false);
  const [showSegmentsPopover, setShowSegmentsPopover] = useState<boolean>(false);
  const [playerErrorCode, setPlayerErrorCode] = useState<number | null>(null);

  // Static embed source: startTime is resolved synchronously above, so the
  // iframe URL is stable for the whole lifetime of this component and never
  // reloads on tick updates.
  const embedSrc = React.useMemo(() => {
    const originParam =
      typeof window !== 'undefined'
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    return `https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&playsinline=1&enablejsapi=1&rel=0&modestbranding=1&start=${startTime}${originParam}`;
  }, [video.youtubeId, startTime]);

  // Keep references updated for the stable poller / event callbacks
  const segmentsRef = useRef<SponsorSegment[]>([]);
  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  const settingsRef = useRef<SponsorBlockSettings>(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const onEndedRef = useRef<(() => void) | undefined>(onEnded);
  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  // resumePosition can change from Settings; read the latest value via a ref
  // so the poller and lifecycle handlers never use a stale closure.
  const resumeRef = useRef<boolean>(resumePosition);
  useEffect(() => {
    resumeRef.current = resumePosition;
  }, [resumePosition]);

  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPositionSaveRef = useRef<number>(0);
  const durationRef = useRef<number>(0);
  const lastGlobalDurationRef = useRef<number>(0);

  const formatTime = (secs: number): string => {
    if (isNaN(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const savePosition = useCallback(
    (force = false) => {
      const player = playerRef.current;
      if (!player || typeof player.getCurrentTime !== 'function') return;
      try {
        const t = player.getCurrentTime();
        if (typeof t !== 'number' || isNaN(t) || t <= 0) return;
        const now = Date.now();
        if (!force && now - lastPositionSaveRef.current < 5000) return;
        lastPositionSaveRef.current = now;
        if (resumeRef.current) {
          setPlaybackPosition(video.youtubeId, t, durationRef.current);
        }
      } catch {
        /* player not ready */
      }
    },
    [video.youtubeId]
  );

  // Trigger non-intrusive visual skip feedback
  const triggerSkipNotice = useCallback((segment: SponsorSegment) => {
    if (!settingsRef.current.showSkipNotice) return;

    const catLabel = SponsorBlockService.getCategoryLabel(segment.category);
    const notice: SkipNotice = {
      id: `skip-${Date.now()}`,
      category: segment.category,
      categoryLabel: catLabel,
      fromTime: segment.segment[0],
      toTime: segment.segment[1],
      segmentUUID: segment.UUID,
    };

    setActiveNotice(notice);

    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setActiveNotice(null);
    }, 4500);
  }, []);

  const triggerSkipNoticeRef = useRef(triggerSkipNotice);
  useEffect(() => {
    triggerSkipNoticeRef.current = triggerSkipNotice;
  }, [triggerSkipNotice]);

  // Undo skipped segment
  const handleUndoSkip = () => {
    if (!activeNotice || !playerRef.current) return;
    try {
      if (typeof playerRef.current.seekTo === 'function') {
        playerRef.current.seekTo(activeNotice.fromTime, true);
        lastSkippedUUIDRef.current = activeNotice.segmentUUID;
      }
    } catch {}
    setActiveNotice(null);
  };

  // Manual trigger play if browser blocked autoplay
  const handleManualPlay = () => {
    setShowPlayOverlay(false);
    setGlobalIsPlaying(true);

    const player = playerRef.current;
    if (player) {
      try {
        if (typeof player.playVideo === 'function') {
          player.playVideo();
        }
      } catch {}
    }
  };

  // 1. Fetch SponsorBlock segments when the video changes
  useEffect(() => {
    let isSubscribed = true;
    lastSkippedUUIDRef.current = null;

    const fetchSegments = async () => {
      setIsLoadingSegments(true);
      setActiveNotice(null);
      try {
        const fetchedSegments = await SponsorBlockService.getSegments(video.youtubeId);
        if (isSubscribed) {
          setSegments(fetchedSegments);
          setIsLoadingSegments(false);
        }
      } catch {
        if (isSubscribed) {
          setSegments([]);
          setIsLoadingSegments(false);
        }
      }
    };

    fetchSegments();

    return () => {
      isSubscribed = false;
    };
  }, [video.youtubeId]);

  // 2. Playback polling (local state only, so the global context does not
  // re-render on every tick)
  const startPlaybackPolling = useCallback(() => {
    if (pollerRef.current) clearInterval(pollerRef.current);

    pollerRef.current = setInterval(() => {
      if (!isMountedRef.current || !playerRef.current) return;

      try {
        const player = playerRef.current;
        if (typeof player.getCurrentTime !== 'function') return;

        const currentTime = player.getCurrentTime();
        if (typeof currentTime !== 'number' || isNaN(currentTime)) return;

        // Persist playback position (throttled to ~5s) so it survives reloads
        savePosition();

        if (typeof player.getDuration === 'function') {
          const dur = player.getDuration();
          if (typeof dur === 'number' && dur > 0) {
            durationRef.current = dur;
            setPlayerDuration((prev) => (Math.abs(prev - dur) < 0.5 ? prev : dur));
            if (Math.abs(lastGlobalDurationRef.current - dur) > 1) {
              lastGlobalDurationRef.current = dur;
              setGlobalDuration(dur);
            }
          }
        }

        const currentSegments = segmentsRef.current;
        const currentSettings = settingsRef.current;

        // Check if user sought backwards before the last skipped segment
        if (lastSkippedUUIDRef.current && currentSegments.length > 0) {
          const lastSeg = currentSegments.find((s) => s.UUID === lastSkippedUUIDRef.current);
          if (
            lastSeg &&
            (currentTime < lastSeg.segment[0] - 2 || currentTime > lastSeg.segment[1] + 2)
          ) {
            lastSkippedUUIDRef.current = null;
          }
        }

        // SponsorBlock skip evaluation
        const targetSeg = SponsorBlockService.shouldSkip(
          currentTime,
          currentSegments,
          currentSettings,
          lastSkippedUUIDRef.current
        );

        if (targetSeg) {
          const targetEnd = targetSeg.segment[1];
          player.seekTo(targetEnd, true);
          lastSkippedUUIDRef.current = targetSeg.UUID;
          triggerSkipNoticeRef.current(targetSeg);
        }
      } catch {
        // Suppress polling error
      }
    }, 250);
  }, [savePosition, setGlobalDuration]);

  const stopPlaybackPolling = useCallback(() => {
    if (pollerRef.current) {
      clearInterval(pollerRef.current);
      pollerRef.current = null;
    }
  }, []);

  // 3. Bind the YouTube IFrame API to the existing DOM iframe exactly once
  useEffect(() => {
    isMountedRef.current = true;
    let cancelled = false;

    const bindPlayer = async () => {
      const iframeElem = document.getElementById(
        'zenx-yt-iframe-player'
      ) as HTMLIFrameElement | null;
      if (!iframeElem || boundRef.current) return;

      try {
        const YT = await loadYouTubeIframeAPI();
        if (cancelled || boundRef.current || !isMountedRef.current) return;
        boundRef.current = true;

        playerRef.current = new YT.Player('zenx-yt-iframe-player', {
          events: {
            onReady: (event: any) => {
              if (!isMountedRef.current) return;
              setIsIframeLoaded(true);
              try {
                if (startTime > 0) {
                  event.target.seekTo(startTime, true);
                }
                event.target.playVideo();

                if (typeof event.target.getDuration === 'function') {
                  const dur = event.target.getDuration();
                  if (dur > 0) {
                    durationRef.current = dur;
                    setPlayerDuration(dur);
                    setGlobalDuration(dur);
                  }
                }

                // Autoplay-blocked detection: if nothing started playing
                // shortly after ready, surface the manual play overlay.
                setTimeout(() => {
                  if (!isMountedRef.current) return;
                  try {
                    const state = event.target.getPlayerState?.();
                    if (state === -1 || state === 5) {
                      setShowPlayOverlay(true);
                      setIsBuffering(false);
                    }
                  } catch {}
                }, 2000);
              } catch {}
              startPlaybackPolling();
            },
            onStateChange: (event: any) => {
              if (!isMountedRef.current) return;
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED, 3 = BUFFERING, -1 = UNSTARTED, 5 = CUED
              if (event.data === 1) {
                setIsBuffering(false);
                setShowPlayOverlay(false);
                setGlobalIsPlaying(true);
                startPlaybackPolling();
              } else if (event.data === 2) {
                setIsBuffering(false);
                setGlobalIsPlaying(false);
                stopPlaybackPolling();
                try {
                  const cur = event.target.getCurrentTime?.();
                  if (typeof cur === 'number' && cur > 0) {
                    setGlobalCurrentTime(cur);
                    savePosition(true);
                  }
                } catch {}
              } else if (event.data === 3) {
                setIsBuffering(true);
              } else if (event.data === 0) {
                setIsBuffering(false);
                setGlobalIsPlaying(false);
                stopPlaybackPolling();
                // Video finished: clear the resume point so a rewatch starts fresh
                clearPlaybackPosition(video.youtubeId);
                setGlobalCurrentTime(0);
                if (onEndedRef.current) onEndedRef.current();
              } else if (event.data === -1 || event.data === 5) {
                try {
                  event.target.playVideo();
                } catch {}
              }
            },
            onError: (event: any) => {
              if (!isMountedRef.current) return;
              setIsIframeLoaded(true);
              setIsBuffering(false);
              stopPlaybackPolling();
              setPlayerErrorCode(typeof event?.data === 'number' ? event.data : -1);
            },
          },
        });
      } catch (err) {
        console.warn('YouTube Player binding notice:', err);
        // The raw iframe still plays with YouTube's own controls.
        setIsIframeLoaded(true);
        setIsBuffering(false);
      }
    };

    bindPlayer();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
    };
    // The component is keyed by video id; startTime is resolved once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.youtubeId]);

  // Keyboard shortcuts for an improved playback experience.
  // Space: play/pause · ←/→: seek ±5s · ↑/↓: volume · F: fullscreen · M: mute · 0-9: seek to n×10%
  useEffect(() => {
    const handleKeydown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (!playerRef.current) return;
      const p = playerRef.current;
      const dur = typeof p.getDuration === 'function' ? p.getDuration() || 0 : 0;

      switch (e.key) {
        case ' ':
        case 'Spacebar':
          e.preventDefault();
          if (typeof p.playVideo === 'function' && typeof p.pauseVideo === 'function') {
            if (p.getPlayerState?.() === 1) p.pauseVideo();
            else p.playVideo();
          }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (typeof p.seekTo === 'function')
            p.seekTo(
              Math.max(0, (typeof p.getCurrentTime === 'function' ? p.getCurrentTime() : 0) - 5),
              true
            );
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (typeof p.seekTo === 'function')
            p.seekTo(
              Math.min(dur, (typeof p.getCurrentTime === 'function' ? p.getCurrentTime() : 0) + 5),
              true
            );
          break;
        case 'ArrowUp':
          e.preventDefault();
          if (typeof p.setVolume === 'function') {
            p.setVolume(Math.min(100, (p.getVolume?.() ?? 0) + 10));
            if (typeof p.unMute === 'function') p.unMute();
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (typeof p.setVolume === 'function') {
            p.setVolume(Math.max(0, (p.getVolume?.() ?? 0) - 10));
          }
          break;
        case 'f':
        case 'F':
          if (containerRef.current) {
            if (document.fullscreenElement) document.exitFullscreen?.();
            else containerRef.current.requestFullscreen?.();
          }
          break;
        case 'm':
        case 'M':
          if (typeof p.mute === 'function' && typeof p.unMute === 'function') {
            if (p.isMuted?.()) p.unMute();
            else p.mute();
          }
          break;
        default:
          if (/^[0-9]$/.test(e.key) && dur > 0 && typeof p.seekTo === 'function') {
            e.preventDefault();
            p.seekTo((Number(e.key) / 10) * dur, true);
          }
      }
    };

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, []);

  // Persist the position when the app goes to the background or the page is
  // being hidden / unloaded (Android lifecycle, tab switches, reloads).
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') savePosition(true);
    };
    const handlePageHide = () => savePosition(true);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [savePosition]);

  // Cleanup: preserve the final position into context and storage
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      if (playerRef.current && typeof playerRef.current.getCurrentTime === 'function') {
        try {
          const finalTime = playerRef.current.getCurrentTime();
          if (typeof finalTime === 'number' && !isNaN(finalTime) && finalTime > 0) {
            setGlobalCurrentTime(finalTime);
            if (resumeRef.current)
              setPlaybackPosition(video.youtubeId, finalTime, durationRef.current);
          }
        } catch {}
      }
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      if (pollerRef.current) clearInterval(pollerRef.current);
    };
  }, [setGlobalCurrentTime, video.youtubeId]);

  const activeCategoriesCount = segments.filter(
    (s) => settings.categories[s.category] ?? false
  ).length;

  const playerError =
    playerErrorCode !== null
      ? PLAYER_ERRORS[playerErrorCode] || DEFAULT_PLAYER_ERROR
      : null;

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-gray-200 dark:border-[#222] select-none group"
    >
      {/* Fast Direct Native IFrame - Instant Load without black screen */}
      <iframe
        id="zenx-yt-iframe-player"
        src={embedSrc}
        title={video.title}
        className="w-full h-full border-0 absolute inset-0 z-0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
        allowFullScreen
        onLoad={() => setIsIframeLoaded(true)}
      />

      {/* Poster Placeholder (shown briefly before first frame renders to eliminate pure black screen) */}
      {!isIframeLoaded && (
        <div className="absolute inset-0 z-10 bg-black flex items-center justify-center pointer-events-none transition-opacity duration-300">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={video.thumbnailUrl || `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
            alt={video.title}
            className="w-full h-full object-cover blur-xs opacity-60 scale-105"
          />
          <div className="absolute flex flex-col items-center gap-2">
            <div className="w-12 h-12 rounded-full border-3 border-red-500 border-t-transparent animate-spin" />
            <span className="text-xs text-white/90 font-medium drop-shadow-md">Memuat video...</span>
          </div>
        </div>
      )}

      {/* Buffering indicator (after the poster is gone) */}
      {isIframeLoaded && isBuffering && !playerError && !showPlayOverlay && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="w-12 h-12 rounded-full bg-black/50 backdrop-blur-xs flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-white animate-spin" />
          </div>
        </div>
      )}

      {/* Play Overlay if autoplay was prevented by browser */}
      {showPlayOverlay && !playerError && (
        <div
          onClick={handleManualPlay}
          className="absolute inset-0 z-20 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center cursor-pointer group/play"
        >
          <div className="w-16 h-16 rounded-full bg-red-600 group-hover/play:scale-110 group-hover/play:bg-red-700 text-white flex items-center justify-center shadow-2xl transition-transform">
            <Play className="w-7 h-7 fill-white translate-x-0.5" />
          </div>
          <span className="text-white text-xs font-semibold mt-3 bg-black/70 px-3 py-1 rounded-full">
            Ketuk untuk melanjutkan video
          </span>
        </div>
      )}

      {/* Player error state (unavailable / private / embed-disabled / ...) */}
      {playerError && (
        <div className="absolute inset-0 z-20 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center text-center px-6">
          <div className="w-14 h-14 rounded-full bg-red-950/60 border border-red-500/30 text-red-400 flex items-center justify-center mb-3">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h3 className="text-white font-bold text-sm sm:text-base">{playerError.title}</h3>
          <p className="text-gray-400 text-xs mt-1 max-w-sm leading-relaxed">{playerError.message}</p>
          <div className="flex items-center gap-2 mt-4">
            <a
              href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka di YouTube
            </a>
            {onEnded && (
              <button
                onClick={() => onEnded()}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                Video berikutnya
              </button>
            )}
          </div>
        </div>
      )}

      {/* SPONSORBLOCK VISUAL SEGMENT INDICATOR BAR */}
      {playerDuration > 0 && segments.length > 0 && (
        <div
          id="sponsorblock-timeline-markers"
          className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/40 pointer-events-none z-10 overflow-hidden flex"
        >
          {segments.map((seg, idx) => {
            const startPct = Math.min(100, Math.max(0, (seg.segment[0] / playerDuration) * 100));
            const endPct = Math.min(100, Math.max(0, (seg.segment[1] / playerDuration) * 100));
            const widthPct = Math.max(0.5, endPct - startPct);
            const color = CATEGORY_LABELS[seg.category]?.color || '#00d482';
            const isCategoryActive = settings.categories[seg.category];

            return (
              <div
                key={`${seg.UUID}-${idx}`}
                title={`SponsorBlock: ${SponsorBlockService.getCategoryLabel(seg.category)} (${formatTime(seg.segment[0])} - ${formatTime(seg.segment[1])})`}
                className="absolute top-0 bottom-0 transition-opacity"
                style={{
                  left: `${startPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: color,
                  opacity: isCategoryActive && settings.enabled ? 0.9 : 0.35,
                }}
              />
            );
          })}
        </div>
      )}

      {/* FLOATING SPONSORBLOCK STATUS BADGE (Top Right of Player) */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <button
          id="sponsorblock-status-pill"
          onClick={() => setShowSegmentsPopover(!showSegmentsPopover)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md transition-all shadow-md ${
            !settings.enabled
              ? 'bg-black/60 text-gray-400 border border-white/10 hover:bg-black/80'
              : segments.length > 0
              ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/90'
              : 'bg-black/60 text-gray-300 border border-white/15 hover:bg-black/80'
          }`}
          title="SponsorBlock Info"
        >
          {settings.enabled ? (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <ShieldAlert className="w-3.5 h-3.5 text-gray-400" />
          )}
          <span>
            {isLoadingSegments
              ? 'Checking...'
              : !settings.enabled
              ? 'SB Disabled'
              : segments.length > 0
              ? `SB: ${activeCategoriesCount}/${segments.length} segments`
              : 'SB: Clean'}
          </span>
        </button>
      </div>

      {/* POPUP: DETAILED SPONSORBLOCK SEGMENTS LIST FOR THIS VIDEO */}
      {showSegmentsPopover && (
        <div
          id="sponsorblock-segments-modal"
          className="absolute top-12 right-3 z-30 w-72 max-w-[90vw] p-3.5 bg-gray-950/95 backdrop-blur-xl border border-gray-800 text-white rounded-2xl shadow-2xl text-xs animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-800">
            <div className="flex items-center gap-1.5 font-bold text-gray-200">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>SponsorBlock Segments</span>
            </div>
            <button
              onClick={() => setShowSegmentsPopover(false)}
              className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-gray-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
            {segments.length === 0 ? (
              <p className="text-gray-400 text-center py-3 text-[11px]">
                No sponsor segments reported for this video yet.
              </p>
            ) : (
              segments.map((seg, i) => {
                const info = CATEGORY_LABELS[seg.category] || {
                  label: seg.category,
                  idLabel: seg.category,
                  color: '#00d482',
                };
                const isEnabled = settings.categories[seg.category] && settings.enabled;

                return (
                  <div
                    key={seg.UUID || i}
                    className="flex items-center justify-between p-2 rounded-lg bg-gray-900/80 border border-gray-800/80"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: info.color }}
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[11px] truncate">{info.idLabel}</p>
                        <p className="text-[10px] text-gray-400 font-mono">
                          {formatTime(seg.segment[0])} - {formatTime(seg.segment[1])}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                        isEnabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-gray-800 text-gray-400'
                      }`}
                    >
                      {isEnabled ? 'Will Skip' : 'Ignored'}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-3 pt-2 border-t border-gray-800/80 flex items-center justify-between text-[10px] text-gray-400">
            <span>Powered by Ajay&apos;s SponsorBlock</span>
            <span className="font-mono">v2.5.0</span>
          </div>
        </div>
      )}

      {/* NON-INTRUSIVE SPONSORBLOCK SKIP NOTICE (TOAST / BANNER) */}
      {activeNotice && settings.showSkipNotice && (
        <div
          id="sponsorblock-skip-toast"
          className="absolute bottom-5 left-4 right-4 sm:left-auto sm:right-4 z-30 max-w-sm flex items-center justify-between gap-3 px-3.5 py-2.5 bg-gray-950/90 dark:bg-black/90 backdrop-blur-md text-white border border-emerald-500/50 rounded-xl shadow-2xl animate-in slide-in-from-bottom-2 duration-200"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
              <Zap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-100 truncate">
                SponsorBlock &bull; {activeNotice.categoryLabel} dilewati
              </p>
              <p className="text-[10px] text-emerald-400/90 font-mono">
                {formatTime(activeNotice.fromTime)} &rarr; {formatTime(activeNotice.toTime)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="sponsorblock-undo-skip-btn"
              onClick={handleUndoSkip}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold transition-colors shadow-xs"
              title="Undo Skip and go back"
            >
              <Undo2 className="w-3 h-3" />
              <span>Undo</span>
            </button>

            <button
              onClick={() => setActiveNotice(null)}
              className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
