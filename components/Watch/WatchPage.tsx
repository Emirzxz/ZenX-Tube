'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ThumbsUp,
  ThumbsDown,
  Share2,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  MoreHorizontal,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Play,
  Clock,
  Shield,
  Zap,
  Loader2,
  Keyboard,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { CommentSection } from './CommentSection';
import { YouTubePlayer } from './YouTubePlayer';
import { Video } from '@/types';
import { useDeArrow } from '@/hooks/useDeArrow';
import { formatCompactViews, formatExactViews } from '@/lib/youtube-views';
import { getAutoplayNext, setAutoplayNext } from '@/lib/player-preferences';

const RelatedVideoRow: React.FC<{
  video: Video;
  onPlay: (video: Video) => void;
  onOpenChannel: (channelTitle: string, channelAvatar: string) => void;
}> = ({ video, onPlay, onOpenChannel }) => {
  const { title: displayTitle, thumbnailUrl: displayThumbnail } = useDeArrow(video);

  return (
    <div
      id={`related-video-${video.id}`}
      onClick={() => onPlay(video)}
      className="flex gap-3 group cursor-pointer p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-[#202020] transition-colors"
    >
      {/* Mini thumbnail */}
      <div className="relative w-40 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={displayThumbnail || video.thumbnailUrl}
          alt={displayTitle || video.title}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src !== video.thumbnailUrl && video.thumbnailUrl) {
              target.src = video.thumbnailUrl;
            } else if (video.youtubeId && !target.src.includes('hqdefault')) {
              target.src = `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`;
            } else {
              target.src = `https://picsum.photos/seed/${encodeURIComponent(video.title || video.id)}/640/360`;
            }
          }}
        />
        {video.isLive || video.duration?.toUpperCase() === 'LIVE' || (typeof video.title === 'string' && /\b(LIVE\s+STREAMING|SIARAN\s+LANGSUNG|24\s*JAM\s+NONSTOP)\b/i.test(video.title)) ? (
          <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-red-600 text-white text-[9px] font-bold rounded-xs tracking-wider uppercase shadow-xs">
            LIVE
          </div>
        ) : (
          <div className="absolute bottom-1 right-1 px-1 py-0.2 bg-black/80 text-white text-[10px] font-semibold rounded-sm">
            {video.duration}
          </div>
        )}
      </div>

      {/* Details */}
      <div className="min-w-0 flex-1 flex flex-col justify-start">
        <h4
          className="text-xs sm:text-sm font-semibold text-gray-900 dark:text-gray-100 line-clamp-2 leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors"
          title={displayTitle || video.title}
        >
          {displayTitle || video.title}
        </h4>
        <div
          className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400 mt-1 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer w-fit"
          onClick={(e) => {
            e.stopPropagation();
            onOpenChannel(video.channelTitle, video.channelAvatar);
          }}
        >
          <span className="truncate hover:underline">{video.channelTitle}</span>
          {video.verified && <CheckCircle2 className="w-3 h-3 shrink-0 text-gray-500 fill-gray-400/20" />}
        </div>
        <span className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
          {new Intl.NumberFormat().format(video.views)} views • {video.uploadedAt}
        </span>
      </div>
    </div>
  );
};

// Helper to format subscriber count accurately
const formatSubscriberCount = (subText: string | undefined): string => {
  if (!subText) return 'Subscribers';
  const clean = subText.trim();
  if (/(?:subscribers?|pelanggan|pengikut|abonnés|suscriptores)$/i.test(clean)) {
    return clean;
  }
  return `${clean} subscribers`;
};

// Helper to auto-linkify URLs inside the video description
const renderDescriptionText = (text: string) => {
  if (!text) return 'Tidak ada deskripsi video.';

  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="text-blue-600 dark:text-blue-400 hover:underline break-all font-medium"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

export const WatchPage: React.FC = () => {
  const {
    activeVideo,
    videos,
    playVideoById,
    subscribedChannelIds,
    toggleSubscribe,
    likedVideoIds,
    dislikedVideoIds,
    toggleLikeVideo,
    toggleDislikeVideo,
    watchLaterIds,
    toggleWatchLater,
    setShareModalVideo,
    sponsorBlockSettings,
    openChannel,
    minimizeWatchToPopUp,
  } = useApp();

  const { title: watchVideoTitle } = useDeArrow(activeVideo);
  const [isDescExpanded, setIsDescExpanded] = useState(false);
  const [isAutoplay, setIsAutoplay] = useState<boolean>(() => getAutoplayNext());

  // Persist the autoplay-next preference across reloads and sessions.
  const toggleAutoplay = () => {
    setIsAutoplay((prev) => {
      const next = !prev;
      setAutoplayNext(next);
      return next;
    });
  };
  const [liveDetails, setLiveDetails] = useState<Partial<Video> | null>(null);

  // Related feed is stored together with the video id it belongs to, so a
  // previous video's recommendations are never shown for the new one and no
  // synchronous state reset is needed inside the fetch effect.
  const [relatedFeed, setRelatedFeed] = useState<{
    videoId: string;
    items: Video[];
    page: number;
    hasMore: boolean;
    error: string | null;
  }>({ videoId: '', items: [], page: 1, hasMore: false, error: null });
  const [isLoadingMoreRelated, setIsLoadingMoreRelated] = useState(false);

  // Swipe down gesture to pop up - exclusively attached to top drag handle
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [isDraggingDown, setIsDraggingDown] = useState<boolean>(false);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);

  const activeVideoId = activeVideo?.id;
  const activeYoutubeId = activeVideo?.youtubeId;
  const activeChannelId = activeVideo?.channelId;
  const activeChannelTitle = activeVideo?.channelTitle;
  const activeVideoTitle = activeVideo?.title;
  const activeVideoSubs = activeVideo?.subscriberCount;

  // Fetch real-time live metadata (authentic exact views, likes, subscriber count, avatar, full description) from YouTube
  useEffect(() => {
    if (!activeVideoId) return;
    let isSubscribed = true;

    const rawYtId = activeYoutubeId || (activeVideoId.startsWith('yt-') ? activeVideoId.replace(/^yt-/, '') : '');
    if (!rawYtId) return;

    const fetchLiveDetails = async () => {
      try {
        const res = await fetch(`/api/youtube/details?videoId=${encodeURIComponent(rawYtId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (isSubscribed && data?.video) {
          setLiveDetails(data.video);
        }
      } catch (err) {
        console.warn('Failed to fetch live video details:', err);
      }
    };

    fetchLiveDetails();

    return () => {
      isSubscribed = false;
    };
  }, [activeVideoId, activeYoutubeId]);

  // Always fetch real-time live channel details (authentic exact subscribers & avatar) directly from YouTube
  useEffect(() => {
    if (!activeVideoId) return;
    let isSubscribed = true;

    const rawChanId = activeChannelId || '';
    const rawChanTitle = activeChannelTitle || '';
    const query = rawChanTitle || rawChanId;

    if (query) {
      fetch(`/api/youtube/channel?q=${encodeURIComponent(query)}`)
        .then((res) => res.json())
        .then((data) => {
          if (isSubscribed && data?.channel) {
            setLiveDetails((prev) => ({
              ...prev,
              subscriberCount: data.channel.subscribers || prev?.subscriberCount,
              channelAvatar: data.channel.avatar || prev?.channelAvatar,
            }));
          }
        })
        .catch(() => {});
    }

    return () => {
      isSubscribed = false;
    };
  }, [activeVideoId, activeChannelId, activeChannelTitle]);

  const handleTopDragStart = (e: React.TouchEvent) => {
    setTouchStartY(e.touches[0].clientY);
    setDragOffsetY(0);
    setIsDraggingDown(false);
  };

  const handleTopDragMove = (e: React.TouchEvent) => {
    if (touchStartY === null) return;
    const currentY = e.touches[0].clientY;
    const diff = currentY - touchStartY;
    if (diff > 10) {
      setDragOffsetY(diff);
      setIsDraggingDown(true);
    }
  };

  const handleTopDragEnd = () => {
    // Deliberate threshold to minimize to popup
    if (dragOffsetY > 100) {
      minimizeWatchToPopUp();
    }
    setTouchStartY(null);
    setDragOffsetY(0);
    setIsDraggingDown(false);
  };

  // Compute local relevance score as instant fallback
  const localRelevantVideos = useMemo(() => {
    if (!activeVideo) return [];
    const pool = videos.filter((v) => v.id !== activeVideo.id);

    const activeKeywords = (activeVideo.title + ' ' + (activeVideo.tags || []).join(' '))
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);

    return pool
      .map((v) => {
        let score = 0;
        if (v.channelTitle && v.channelTitle === activeVideo.channelTitle) score += 60;
        if (v.category && activeVideo.category && v.category === activeVideo.category) score += 30;

        const targetText = (v.title + ' ' + (v.tags || []).join(' ')).toLowerCase();
        for (const kw of activeKeywords) {
          if (targetText.includes(kw)) score += 15;
        }

        return { video: v, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((item) => item.video);
  }, [activeVideo, videos]);

  // Fetch real-time related recommendations from YouTube whenever active video changes
  useEffect(() => {
    if (!activeVideoId) return;
    let isSubscribed = true;

    const fetchRelated = async () => {
      try {
        const rawYtId = activeYoutubeId || (activeVideoId.startsWith('yt-') ? activeVideoId.replace(/^yt-/, '') : '');
        const res = await fetch(
          `/api/youtube/related?videoId=${encodeURIComponent(rawYtId)}&title=${encodeURIComponent(
            activeVideoTitle || ''
          )}&channel=${encodeURIComponent(activeChannelTitle || '')}&page=1&limit=20`
        );

        if (!isSubscribed) return;
        if (!res.ok) {
          setRelatedFeed({
            videoId: activeVideoId,
            items: [],
            page: 1,
            hasMore: false,
            error: 'Could not load recommendations.',
          });
          return;
        }
        const data = await res.json();
        if (!isSubscribed) return;

        if (Array.isArray(data.results) && data.results.length > 0) {
          setRelatedFeed({
            videoId: activeVideoId,
            items: data.results,
            page: 1,
            hasMore: Boolean(data.hasMore),
            error: null,
          });
        } else {
          setRelatedFeed({
            videoId: activeVideoId,
            items: [],
            page: 1,
            hasMore: false,
            error: data?.error || 'No recommendations available for this video.',
          });
        }
      } catch (err) {
        console.warn('Failed to load related videos from API:', err);
        if (isSubscribed) {
          setRelatedFeed({
            videoId: activeVideoId,
            items: [],
            page: 1,
            hasMore: false,
            error: 'Network error while loading recommendations.',
          });
        }
      }
    };

    fetchRelated();

    return () => {
      isSubscribed = false;
    };
  }, [activeVideoId, activeYoutubeId, activeVideoTitle, activeChannelTitle]);

  // Only show related results that belong to the current video; while the new
  // video's list is still loading, the derived state reads as "loading".
  const relatedIsCurrent = relatedFeed.videoId === activeVideoId;
  const dynamicRelated = relatedIsCurrent ? relatedFeed.items : [];
  const relatedHasMore = relatedIsCurrent && relatedFeed.hasMore;
  const relatedError = relatedIsCurrent ? relatedFeed.error : null;
  const isLoadingRelated = !relatedIsCurrent;

  const loadMoreRelated = useCallback(async () => {
    if (isLoadingMoreRelated || !relatedHasMore) return;
    setIsLoadingMoreRelated(true);
    const currentVideoId = activeVideoId || '';
    try {
      const rawYtId =
        activeYoutubeId || (currentVideoId.startsWith('yt-') ? currentVideoId.replace(/^yt-/, '') : '');
      const nextPage = relatedFeed.page + 1;
      const res = await fetch(
        `/api/youtube/related?videoId=${encodeURIComponent(rawYtId)}&title=${encodeURIComponent(
          activeVideoTitle || ''
        )}&channel=${encodeURIComponent(activeChannelTitle || '')}&page=${nextPage}&limit=20`
      );
      if (!res.ok) return;
      const data = await res.json();
      const incoming: Video[] = Array.isArray(data.results) ? data.results : [];
      setRelatedFeed((prev) => {
        if (prev.videoId !== currentVideoId) return prev;
        const seen = new Set(prev.items.map((v) => v.youtubeId || v.id));
        const unique = incoming.filter((v) => !seen.has(v.youtubeId || v.id) && v.id !== currentVideoId);
        return {
          ...prev,
          items: [...prev.items, ...unique],
          page: nextPage,
          hasMore: Boolean(data.hasMore) && incoming.length > 0,
        };
      });
    } catch {
      // keep the existing list on failure
    } finally {
      setIsLoadingMoreRelated(false);
    }
  }, [
    isLoadingMoreRelated,
    relatedHasMore,
    relatedFeed.page,
    activeYoutubeId,
    activeVideoId,
    activeVideoTitle,
    activeChannelTitle,
  ]);

  if (!activeVideo) return null;

  const isSubscribed = subscribedChannelIds.includes(activeVideo.channelId);
  const isLiked = likedVideoIds.includes(activeVideo.id);
  const isDisliked = dislikedVideoIds.includes(activeVideo.id);
  const isSaved = watchLaterIds.includes(activeVideo.id);

  // Live metadata or fallback with preservation of authentic data
  const isPlaceholderAvatar = (url?: string) => !url || url.includes('picsum.photos') || url.includes('dicebear.com');
  const isPlaceholderSubs = (sub?: string) => !sub || sub === '100K+' || sub === '500K+' || sub === 'Subscribers' || sub === '100K';

  const displayViews = (liveDetails?.views && liveDetails.views > 0) ? liveDetails.views : activeVideo.views;
  const displayLikes = (liveDetails?.likes && liveDetails.likes > 0) ? liveDetails.likes : activeVideo.likes;

  const displaySubsRaw = (liveDetails?.subscriberCount && !isPlaceholderSubs(liveDetails.subscriberCount))
    ? liveDetails.subscriberCount
    : (!isPlaceholderSubs(activeVideo.subscriberCount) ? activeVideo.subscriberCount : (liveDetails?.subscriberCount || activeVideo.subscriberCount));
  
  const displaySubs = formatSubscriberCount(displaySubsRaw);
  const displayUploadedAt = (liveDetails?.uploadedAt && liveDetails.uploadedAt !== 'Recently') ? liveDetails.uploadedAt : activeVideo.uploadedAt;
  const displayDescription = (liveDetails?.description && liveDetails.description !== 'Tonton video di ZenX Tube player.') ? liveDetails.description : activeVideo.description;
  
  const displayAvatar = (liveDetails?.channelAvatar && !isPlaceholderAvatar(liveDetails.channelAvatar))
    ? liveDetails.channelAvatar
    : (!isPlaceholderAvatar(activeVideo.channelAvatar) ? activeVideo.channelAvatar : (liveDetails?.channelAvatar || activeVideo.channelAvatar));

  // Final related list: dynamic API results first, fallback to relevant local videos
  const relatedVideos = dynamicRelated.length > 0 ? dynamicRelated : localRelevantVideos;

  const formatViews = (views: number): string => {
    return formatExactViews(views);
  };

  const handlePlayRelated = (video: Video) => {
    playVideoById(video.id, video);
  };

  const handleVideoEnded = () => {
    if (!isAutoplay) return;
    // Never autoplay the video that just ended (related API results can
    // include it); pick the first genuinely different recommendation.
    const nextVideo = relatedVideos.find((v) => v.id !== activeVideo?.id);
    if (nextVideo) {
      playVideoById(nextVideo.id, nextVideo);
    }
  };

  return (
    <div className="w-full max-w-[1920px] mx-auto p-3 sm:p-6 lg:px-8">
      {/* Top Drag Handle & Minimize Bar (touch drag is isolated here, won't trigger while scrolling content) */}
      <div
        id="watch-drag-handle-bar"
        onTouchStart={handleTopDragStart}
        onTouchMove={handleTopDragMove}
        onTouchEnd={handleTopDragEnd}
        className="flex items-center justify-between py-2 px-3 mb-2 text-gray-600 dark:text-gray-400 select-none bg-gray-100/70 dark:bg-[#1c1c1c]/80 backdrop-blur-md rounded-2xl border border-gray-200/60 dark:border-[#2b2b2b] transition-all"
        style={{
          transform: isDraggingDown ? `translateY(${Math.min(dragOffsetY, 80)}px)` : 'none',
          boxShadow: isDraggingDown ? '0 10px 25px -5px rgba(0,0,0,0.3)' : 'none',
        }}
      >
        <button
          id="watch-minimize-to-popup-btn"
          onClick={minimizeWatchToPopUp}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-[#282828] hover:bg-gray-100 dark:hover:bg-[#333] text-gray-800 dark:text-gray-200 text-xs font-semibold transition-all shadow-xs active:scale-95 group cursor-pointer border border-gray-200 dark:border-[#3a3a3a]"
          title="Minimize to floating pop-up"
        >
          <ChevronDown className="w-4 h-4 text-red-500 group-hover:translate-y-0.5 transition-transform" />
          <span>Tutup / Pop-up</span>
        </button>

        {/* Pull handle indicator on mobile */}
        <div
          onClick={minimizeWatchToPopUp}
          className="flex flex-col items-center cursor-pointer group py-1 px-4"
          title="Tarik ke bawah atau klik untuk pop up"
        >
          <div
            className={`w-14 h-1.5 rounded-full transition-all duration-150 ${
              isDraggingDown ? 'bg-red-500 scale-x-110' : 'bg-gray-300 dark:bg-gray-600 group-hover:bg-red-500'
            }`}
          />
          <span className="text-[10px] text-gray-500 dark:text-gray-400 mt-0.5 font-medium">
            {isDraggingDown ? 'Lepas untuk pop-up' : 'Tarik ke bawah untuk pop-up'}
          </span>
        </div>

        <button
          id="watch-shortcuts-btn"
          onClick={() => setShowShortcuts((v) => !v)}
          className="p-2 rounded-full hover:bg-gray-200/70 dark:hover:bg-[#2a2a2a] text-gray-600 dark:text-gray-400 transition-colors cursor-pointer"
          title="Pintasan papan ketik"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard className="w-4 h-4" />
        </button>

        <button
          onClick={minimizeWatchToPopUp}
          className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white hidden sm:flex items-center gap-1 cursor-pointer"
        >
          <span>Floating mode</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Keyboard shortcuts popover */}
      {showShortcuts && (
        <div
          id="watch-shortcuts-popover"
          className="mb-3 p-4 bg-gray-950/95 backdrop-blur-xl border border-gray-800 dark:border-[#2a2a2a] rounded-2xl shadow-2xl animate-in fade-in duration-150"
        >
          <div className="flex items-center gap-2 mb-3">
            <Keyboard className="w-4 h-4 text-red-500" />
            <h3 className="text-sm font-bold text-white">Pintasan Papan Ketik</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {[
              { keys: 'Space', desc: 'Play / Pause' },
              { keys: '← / →', desc: 'Maju / Mundur 5s' },
              { keys: '↑ / ↓', desc: 'Volume' },
              { keys: 'F', desc: 'Fullscreen' },
              { keys: 'M', desc: 'Bisu / Tak bisu' },
              { keys: '0–9', desc: 'Lompat ke n×10%' },
            ].map((sc) => (
              <div key={sc.keys} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/5 border border-white/10">
                <span className="text-gray-300">{sc.desc}</span>
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono font-semibold">{sc.keys}</kbd>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        {/* MAIN COLUMN: Video Player & Details */}
        <div className="flex-1 min-w-0">
          {/* Integrated SponsorBlock YouTube Player */}
          <YouTubePlayer
            key={activeVideo.id}
            video={activeVideo}
            settings={sponsorBlockSettings}
            onEnded={handleVideoEnded}
          />

          {/* Video Title */}
          <h1
            className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mt-4 leading-snug"
            title={watchVideoTitle || activeVideo.title}
          >
            {watchVideoTitle || activeVideo.title}
          </h1>

          {/* Channel & Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 mt-3 pb-3 border-b border-gray-200 dark:border-[#272727]">
            {/* Channel Info & Subscribe Button */}
            <div className="flex items-center gap-3">
              <div
                className="flex items-center gap-3 cursor-pointer group/chan"
                onClick={() => openChannel(activeVideo.channelTitle, displayAvatar)}
                title={`Go to ${activeVideo.channelTitle}'s channel`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={displayAvatar}
                  alt={activeVideo.channelTitle}
                  className="w-10 h-10 rounded-full object-cover border border-gray-200 dark:border-[#383838] group-hover/chan:opacity-80 transition-opacity"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(activeVideo.channelTitle || 'YT')}&backgroundColor=e11d48,2563eb,d97706`;
                  }}
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-gray-900 dark:text-white group-hover/chan:underline">
                      {activeVideo.channelTitle}
                    </span>
                    {activeVideo.verified && (
                      <CheckCircle2 className="w-4 h-4 text-gray-500 fill-gray-400/20" />
                    )}
                  </div>
                  <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
                    {displaySubs}
                  </span>
                </div>
              </div>

              <button
                id="watch-subscribe-btn"
                onClick={() => toggleSubscribe(activeVideo.channelId)}
                className={`ml-2 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                  isSubscribed
                    ? 'bg-gray-200 dark:bg-[#272727] text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-[#333]'
                    : 'bg-black text-white dark:bg-white dark:text-black hover:opacity-90'
                }`}
              >
                {isSubscribed ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500/20" />
                    <span>Disubscribe</span>
                  </>
                ) : (
                  <span>Subscribe</span>
                )}
              </button>
            </div>

            {/* Action Buttons (Like, Dislike, Share, Save) */}
            <div className="flex items-center gap-2 overflow-x-auto">
              {/* Like / Dislike pill */}
              <div className="flex items-center rounded-full bg-gray-100 dark:bg-[#272727] p-0.5 border border-gray-200 dark:border-[#383838]">
                <button
                  id="watch-like-btn"
                  onClick={() => toggleLikeVideo(activeVideo.id, activeVideo)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-l-full text-xs font-semibold transition-colors hover:bg-gray-200 dark:hover:bg-[#333] cursor-pointer active:scale-95 ${
                    isLiked ? 'text-blue-600 dark:text-blue-400' : 'text-gray-800 dark:text-gray-200'
                  }`}
                >
                  <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-blue-600 dark:fill-blue-400' : ''}`} />
                  <span>{formatCompactViews(displayLikes + (isLiked ? 1 : 0))}</span>
                </button>
                <div className="w-px h-5 bg-gray-300 dark:bg-[#3e3e3e]" />
                <button
                  id="watch-dislike-btn"
                  onClick={() => toggleDislikeVideo(activeVideo.id)}
                  className={`px-3 py-1.5 rounded-r-full text-xs font-semibold transition-colors hover:bg-gray-200 dark:hover:bg-[#333] cursor-pointer active:scale-95 ${
                    isDisliked ? 'text-red-500' : 'text-gray-800 dark:text-gray-200'
                  }`}
                >
                  <ThumbsDown className={`w-4 h-4 ${isDisliked ? 'fill-red-500' : ''}`} />
                </button>
              </div>

              {/* Share Button */}
              <button
                id="watch-share-btn"
                onClick={() => setShareModalVideo(activeVideo)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-gray-100 dark:bg-[#272727] hover:bg-gray-200 dark:hover:bg-[#333] border border-gray-200 dark:border-[#383838] text-xs font-semibold text-gray-800 dark:text-gray-200 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Share</span>
              </button>

              {/* Save / Watch Later */}
              <button
                id="watch-save-btn"
                onClick={() => toggleWatchLater(activeVideo.id, activeVideo)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-full border border-gray-200 dark:border-[#383838] text-xs font-semibold transition-colors ${
                  isSaved
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200'
                    : 'bg-gray-100 dark:bg-[#272727] hover:bg-gray-200 dark:hover:bg-[#333] text-gray-800 dark:text-gray-200'
                }`}
              >
                {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>

          {/* Description Card */}
          <div
            id="watch-video-description-card"
            className="mt-4 p-4 rounded-2xl bg-gray-100/90 dark:bg-[#181818] border border-gray-200/70 dark:border-[#262626] text-xs sm:text-sm text-gray-800 dark:text-gray-200 transition-all shadow-xs"
          >
            {/* Header info (views, date, category) */}
            <div className="flex items-center gap-2 font-bold text-gray-900 dark:text-white mb-2.5 flex-wrap">
              <span>{formatViews(displayViews)} views</span>
              <span className="text-gray-400 dark:text-gray-500">•</span>
              <span>{displayUploadedAt}</span>
              {activeVideo.category && (
                <span className="px-2 py-0.5 bg-gray-200 dark:bg-[#282828] text-gray-700 dark:text-gray-300 rounded-md text-xs font-medium">
                  {activeVideo.category}
                </span>
              )}
            </div>

            {/* Description Body (Full expansion or 3-line clamp) */}
            <div
              className={`leading-relaxed whitespace-pre-wrap break-words text-gray-700 dark:text-gray-300 transition-all ${
                isDescExpanded ? 'max-h-none' : 'line-clamp-3'
              }`}
            >
              {renderDescriptionText(displayDescription)}
            </div>

            {/* Tags */}
            {activeVideo.tags && activeVideo.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t border-gray-200/60 dark:border-[#262626]">
                {Array.from(new Set(activeVideo.tags)).map((tag, idx) => (
                  <span
                    key={`watch-tag-${tag}-${idx}`}
                    className="text-xs text-red-600 dark:text-red-400 hover:underline font-medium cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    #{tag.replace(/\s+/g, '')}
                  </span>
                ))}
              </div>
            )}

            {/* Expand / Collapse Button */}
            <div className="mt-3 flex items-center justify-between pt-1">
              <button
                id="watch-toggle-desc-btn"
                type="button"
                className="text-xs font-bold text-gray-900 dark:text-white hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1 transition-colors cursor-pointer py-1"
                onClick={() => setIsDescExpanded(!isDescExpanded)}
              >
                {isDescExpanded ? (
                  <>
                    <span>Tampilkan lebih sedikit</span>
                    <ChevronUp className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>Tampilkan lebih banyak / Selengkapnya</span>
                    <ChevronDown className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Comments Section Component */}
          <CommentSection videoId={activeVideo.id} commentsCount={activeVideo.commentsCount} />
        </div>

        {/* RIGHT SIDEBAR: Up Next / Related Videos */}
        <div className="w-full lg:w-96 shrink-0 space-y-3">
          {/* Autoplay header */}
          <div className="flex items-center justify-between px-1 pb-1">
            <span className="text-sm font-bold text-gray-900 dark:text-white">Up next</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">Autoplay</span>
              <button
                id="watch-toggle-autoplay-btn"
                onClick={toggleAutoplay}
                className={`w-9 h-5 rounded-full transition-colors relative ${
                  isAutoplay ? 'bg-blue-600' : 'bg-gray-300 dark:bg-[#404040]'
                }`}
              >
                <div
                  className={`w-3.5 h-3.5 rounded-full bg-white transition-transform absolute top-0.75 ${
                    isAutoplay ? 'right-0.75' : 'left-0.75'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Related Video Cards list */}
          <div className="space-y-3">
            {isLoadingRelated && dynamicRelated.length === 0 && (
              <div className="flex items-center justify-center py-6 gap-2 text-xs text-gray-500">
                <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                <span>Loading recommended videos...</span>
              </div>
            )}
            {!isLoadingRelated && relatedError && dynamicRelated.length === 0 && localRelevantVideos.length === 0 && (
              <div
                role="status"
                className="px-3 py-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300"
              >
                {relatedError}
              </div>
            )}
            {relatedVideos.map((video, idx) => (
              <RelatedVideoRow
                key={`related-${video.id}-${idx}`}
                video={video}
                onPlay={handlePlayRelated}
                onOpenChannel={(title, avatar) => openChannel(title, avatar)}
              />
            ))}
            {relatedHasMore && !isLoadingRelated && (
              <button
                id="watch-load-more-related-btn"
                onClick={loadMoreRelated}
                disabled={isLoadingMoreRelated}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-[#222] dark:hover:bg-[#2a2a2a] text-xs font-semibold text-gray-700 dark:text-gray-200 disabled:opacity-60 transition-colors"
              >
                {isLoadingMoreRelated ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-red-600" />
                    <span>Loading more...</span>
                  </>
                ) : (
                  <span>Show more recommendations</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
