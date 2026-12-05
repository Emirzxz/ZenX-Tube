'use client';

import React, { useMemo, useCallback } from 'react';
import { Play, Clock, RotateCcw } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Video } from '@/types';
import { getPlaybackPosition, formatPosition } from '@/lib/playback-position';

/**
 * Continue Watching shelf — surfaces videos the user has started but not
 * finished, with a live progress bar, powered by the persistent playback
 * position store. Rendered on the Home feed.
 */
export const ContinueWatching: React.FC = () => {
  const {
    historyVideoIds,
    savedVideosMap,
    videos,
    shorts,
    searchResults,
    playVideoById,
    setCurrentView,
  } = useApp();

  // Resolve a stored history id into a full Video object.
  const resolveVideo = useCallback(
    (id: string): Video | undefined => {
    if (savedVideosMap && savedVideosMap[id]) return savedVideosMap[id];
    const inVideos = videos.find((v) => v.id === id);
    if (inVideos) return inVideos;
    const inShorts = shorts?.find((s) => s.id === id);
    if (inShorts) return inShorts;
    const inSearch = searchResults?.find((s) => s.id === id);
    if (inSearch) return inSearch;
    if (id.startsWith('yt-')) {
      const rawId = id.replace(/^yt-/, '');
      return {
        id,
        youtubeId: rawId,
        title: 'YouTube Video',
        description: 'Watch video seamlessly on ZenX Tube.',
        channelTitle: 'YouTube Creator',
        channelId: `c-${rawId}`,
        channelAvatar: `https://picsum.photos/seed/${rawId}/100/100`,
        subscriberCount: '100K+',
        verified: true,
        thumbnailUrl: `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`,
        views: 25000,
        likes: 1200,
        dislikes: 10,
        uploadedAt: 'Recently',
        duration: '10:00',
        category: 'YouTube',
        tags: ['YouTube', 'Video'],
        commentsCount: 20,
      };
    }
      return undefined;
    },
    [savedVideosMap, videos, shorts, searchResults]
  );

  // Build the list of in-progress videos (newest history first), capped.
  const items = useMemo(() => {
    const list: { video: Video; position: number; duration: number }[] = [];
    const seen = new Set<string>();

    for (const id of historyVideoIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const video = resolveVideo(id);
      if (!video) continue;
      const saved = getPlaybackPosition(video.youtubeId || video.id);
      if (!saved) continue;
      // Skip if the video is essentially complete (>95%).
      if (saved.d > 0 && saved.t / saved.d > 0.95) continue;
      list.push({ video, position: saved.t, duration: saved.d });
      if (list.length >= 8) break;
    }
    return list;
  }, [historyVideoIds, resolveVideo]);

  if (items.length === 0) return null;

  return (
    <section className="mb-8 animate-in fade-in duration-200">
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="flex items-center gap-2 text-base sm:text-lg font-bold text-gray-900 dark:text-white">
          <Clock className="w-5 h-5 text-red-500" />
          Continue Watching
        </h2>
      </div>

      <div
        id="continue-watching-shelf"
        className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-px-4"
      >
        {items.map(({ video, position, duration }) => {
          const progress = duration > 0 ? Math.min(100, (position / duration) * 100) : 0;
          return (
            <button
              key={video.id}
              id={`continue-watching-${video.id}`}
              onClick={() => playVideoById(video.id, video)}
              className="group relative w-72 sm:w-80 shrink-0 snap-start aspect-video rounded-2xl overflow-hidden bg-black border border-gray-200 dark:border-[#272727] shadow-md hover:shadow-xl transition-all cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={video.thumbnailUrl || `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
                alt={video.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.includes('picsum.photos')) {
                    target.src = `https://picsum.photos/seed/${encodeURIComponent(video.title || video.id)}/480/270`;
                  }
                }}
              />

              {/* Dark gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

              {/* Progress bar */}
              {progress > 0 && (
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                  <div
                    className="h-full bg-red-600"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}

              {/* Play button */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-red-600/90 group-hover:bg-red-600 text-white flex items-center justify-center shadow-xl scale-90 group-hover:scale-100 transition-transform">
                  <Play className="w-5 h-5 fill-white translate-x-0.5" />
                </div>
              </div>

              {/* Position time */}
              <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-semibold font-mono flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatPosition(position)}
              </div>

              {/* Title & channel */}
              <div className="absolute bottom-3 left-3 right-3">
                <h3 className="text-xs font-semibold text-white line-clamp-2 leading-tight">
                  {video.title}
                </h3>
                <p className="text-[10px] text-white/70 truncate mt-1">
                  {video.channelTitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 mt-2 px-1 text-[11px] text-gray-400 dark:text-gray-500">
        <RotateCcw className="w-3 h-3" />
        <span>Ketuk video untuk melanjutkan dari posisi terakhir.</span>
      </div>
    </section>
  );
};
