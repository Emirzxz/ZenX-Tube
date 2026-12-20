'use client';

import { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { DeArrowService, extractCleanYouTubeId } from '@/lib/dearrow';
import { DeArrowBranding } from '@/types';

interface VideoLike {
  id?: string;
  youtubeId?: string;
  title: string;
  thumbnailUrl: string;
}

export function useDeArrow(video: VideoLike | null | undefined) {
  const { deArrowSettings } = useApp();

  const originalTitle = video?.title || '';
  const originalThumbnail = video?.thumbnailUrl || '';
  const rawId = video?.youtubeId || video?.id || '';
  const cleanId = extractCleanYouTubeId(rawId);

  const isDeArrowActive = Boolean(
    deArrowSettings.enabled &&
    (deArrowSettings.alternativeTitles || deArrowSettings.alternativeThumbnails) &&
    cleanId &&
    !cleanId.startsWith('v-')
  );

  // Async branding is keyed by video id: when the card is reused for another
  // video, stale branding from the previous video is never displayed.
  const [asyncBranding, setAsyncBranding] = useState<{
    id: string;
    branding: DeArrowBranding | null;
  } | null>(() => {
    if (isDeArrowActive && cleanId) {
      const cached = DeArrowService.getCachedBranding(cleanId);
      if (cached) return { id: cleanId, branding: cached };
    }
    return null;
  });

  const [loadedIds, setLoadedIds] = useState<string[]>([]);

  // Derive the loading flag instead of storing it: a fetch is in progress
  // exactly while DeArrow is active for this video and no branding (cached or
  // fetched) is available yet.
  const isLoading =
    isDeArrowActive &&
    Boolean(cleanId) &&
    !DeArrowService.getCachedBranding(cleanId) &&
    !loadedIds.includes(cleanId);

  useEffect(() => {
    if (!isDeArrowActive || !cleanId) {
      return;
    }

    // Check synchronous cache first
    const cached = DeArrowService.getCachedBranding(cleanId);
    if (cached) {
      return; // already served synchronously by the state initializer
    }

    let isSubscribed = true;

    DeArrowService.getBranding(cleanId)
      .then((branding) => {
        if (isSubscribed) {
          setAsyncBranding({ id: cleanId, branding });
          setLoadedIds((prev) => (prev.includes(cleanId) ? prev : [...prev, cleanId]));
        }
      })
      .catch(() => {
        if (isSubscribed) {
          setLoadedIds((prev) => (prev.includes(cleanId) ? prev : [...prev, cleanId]));
        }
      });

    return () => {
      isSubscribed = false;
    };
  }, [isDeArrowActive, cleanId]);

  // Derived title and thumbnail calculation
  let displayTitle = originalTitle;
  let displayThumbnail = originalThumbnail;
  let isTitleChanged = false;
  let isThumbnailChanged = false;

  if (isDeArrowActive && cleanId) {
    const branding =
      DeArrowService.getCachedBranding(cleanId) ||
      (asyncBranding?.id === cleanId ? asyncBranding.branding : null);
    if (branding) {
      if (deArrowSettings.alternativeTitles) {
        const bestTitle = DeArrowService.selectBestTitle(branding, originalTitle);
        if (bestTitle && bestTitle !== originalTitle) {
          displayTitle = bestTitle;
          isTitleChanged = true;
        }
      }
      if (deArrowSettings.alternativeThumbnails) {
        const bestThumbnail = DeArrowService.selectBestThumbnailUrl(cleanId, branding, originalThumbnail);
        if (bestThumbnail && bestThumbnail !== originalThumbnail) {
          displayThumbnail = bestThumbnail;
          isThumbnailChanged = true;
        }
      }
    }
  }

  return {
    title: displayTitle,
    thumbnailUrl: displayThumbnail,
    isTitleChanged,
    isThumbnailChanged,
    isDeArrowActive,
    isLoading,
    originalTitle,
    originalThumbnail,
  };
}
