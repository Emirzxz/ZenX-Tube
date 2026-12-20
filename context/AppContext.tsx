'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Video, Channel, Comment, User, NotificationItem, PageView, SponsorBlockSettings, SponsorCategory, DeArrowSettings } from '@/types';
import { INITIAL_VIDEOS, INITIAL_COMMENTS } from '@/data/videos';
import { INITIAL_CHANNELS } from '@/data/channels';
import { INITIAL_SHORTS } from '@/data/shorts';
import { DEFAULT_SPONSORBLOCK_SETTINGS } from '@/lib/sponsorblock';
import { DEFAULT_DEARROW_SETTINGS } from '@/lib/dearrow';
import { getStoredItem, setStoredItem } from '@/lib/indexedDB';
import { filterFreshVideos, isFreshAndHotVideo } from '@/lib/video-freshness';

interface AppContextType {
  user: User | null;
  setUser: (user: User | null) => void;
  signInDemoUser: () => void;
  signOut: () => void;
  isLoginModalOpen: boolean;
  setIsLoginModalOpen: (open: boolean) => void;

  videos: Video[];
  shorts: Video[];
  fetchShorts: (query?: string, isAppend?: boolean) => Promise<void>;
  searchResults: Video[];
  activeVideo: Video | null;
  setActiveVideo: (video: Video | null) => void;
  playVideoById: (id: string, fallbackVideo?: Video) => void;
  playDirectYouTubeVideo: (youtubeIdOrUrl: string) => Promise<void>;
  addNewVideo: (video: Omit<Video, 'id' | 'views' | 'likes' | 'dislikes' | 'uploadedAt' | 'commentsCount'>) => void;
  searchYouTube: (query: string) => Promise<Video[]>;

  // Mini Floating PiP Player
  isMiniPlayerDismissed: boolean;
  dismissMiniPlayer: () => void;
  restoreWatchPage: () => void;
  isPlayerPlaying: boolean;
  setIsPlayerPlaying: (playing: boolean) => void;
  togglePlayerPlay: () => void;
  playerCurrentTime: number;
  setPlayerCurrentTime: React.Dispatch<React.SetStateAction<number>>;
  playerDuration: number;
  setPlayerDuration: React.Dispatch<React.SetStateAction<number>>;

  sponsorBlockSettings: SponsorBlockSettings;
  setSponsorBlockSettings: React.Dispatch<React.SetStateAction<SponsorBlockSettings>>;
  updateSponsorBlockSettings: (partial: Partial<SponsorBlockSettings>) => void;
  toggleSponsorCategory: (category: SponsorCategory) => void;

  deArrowSettings: DeArrowSettings;
  setDeArrowSettings: React.Dispatch<React.SetStateAction<DeArrowSettings>>;
  updateDeArrowSettings: (partial: Partial<DeArrowSettings>) => void;
  resetDeArrowSettings: () => void;

  resumePosition: boolean;
  setResumePosition: (value: boolean) => void;
  toggleResumePosition: () => void;

  currentView: PageView;
  setCurrentView: (view: PageView) => void;
  previousView: PageView;
  setPreviousView: (view: PageView) => void;

  activeChannel: Channel | null;
  setActiveChannel: (channel: Channel | null) => void;
  openChannel: (channelOrTitle: Channel | string, fallbackAvatar?: string, channelId?: string, handle?: string) => void;
  updateChannelInState: (updated: Channel) => void;
  minimizeWatchToPopUp: () => void;

  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchHistory: string[];
  addSearchHistory: (query: string) => void;
  removeSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;

  channels: Channel[];
  subscribedChannelIds: string[];
  toggleSubscribe: (channelId: string) => void;

  likedVideoIds: string[];
  dislikedVideoIds: string[];
  toggleLikeVideo: (videoId: string, videoObj?: Video) => void;
  toggleDislikeVideo: (videoId: string) => void;

  watchLaterIds: string[];
  toggleWatchLater: (videoId: string, videoObj?: Video) => void;
  removeWatchLater: (videoId: string) => void;

  historyVideoIds: string[];
  removeHistoryItem: (videoId: string) => void;
  clearHistory: () => void;

  savedVideosMap: Record<string, Video>;

  comments: Record<string, Comment[]>;
  addComment: (videoId: string, text: string) => void;
  toggleCommentLike: (videoId: string, commentId: string) => void;

  isSidebarOpen: boolean;
  setIsSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;

  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  toggleDarkMode: () => void;

  isVoiceModalOpen: boolean;
  setIsVoiceModalOpen: (open: boolean) => void;

  isMobileSearchOpen: boolean;
  setIsMobileSearchOpen: (open: boolean) => void;

  isUploadModalOpen: boolean;
  setIsUploadModalOpen: (open: boolean) => void;

  isLoadingVideos: boolean;
  setIsLoadingVideos: (loading: boolean) => void;
  fetchTrendingVideos: (isSilent?: boolean, category?: string, forceRefresh?: boolean) => Promise<void>;
  loadMoreVideos: () => Promise<void>;
  isFetchingMore: boolean;
  hasMoreVideos: boolean;
  feedError: string | null;

  shareModalVideo: Video | null;
  setShareModalVideo: (video: Video | null) => void;

  notifications: NotificationItem[];
  unreadNotificationCount: number;
  markNotificationsAsRead: () => void;
  markNotificationAsRead: (id: string) => void;
  removeNotification: (id: string) => void;
  clearAllNotifications: () => void;
}

const DEFAULT_USER: User = {
  id: 'user-default',
  name: 'Developer Account',
  email: 'developer@zenxtube.app',
  avatar: '/friends/saddam.jpg',
  handle: '@zenx_creator',
};

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n-1',
    title: 'freeCodeCamp.org uploaded: Next.js 15 Full Tutorial & App Router',
    channelName: 'freeCodeCamp.org',
    channelAvatar: '/images/freecodecomp.png',
    timeAgo: '2 hours ago',
    thumbnail: 'https://i.ytimg.com/vi/1WmNXEVia8I/hqdefault.jpg',
    isRead: false,
    videoId: 'v-1',
  },
  {
    id: 'n-2',
    title: 'Programming with Mosh is live: Master Modern TypeScript & React',
    channelName: 'Programming with Mosh',
    channelAvatar: '/images/mos.jpg',
    timeAgo: '5 hours ago',
    thumbnail: 'https://i.ytimg.com/vi/Ke90Tje7VS0/hqdefault.jpg',
    isRead: false,
    videoId: 'v-4',
  },
  {
    id: 'n-3',
    title: 'Harvard CS50 posted new lecture materials: CS50 AI Algorithms',
    channelName: 'Harvard CS50',
    channelAvatar: '/images/cs.png',
    timeAgo: '1 day ago',
    thumbnail: 'https://i.ytimg.com/vi/jS4aFq5-91M/hqdefault.jpg',
    isRead: true,
    videoId: 'v-6',
  },
];

const AppContext = createContext<AppContextType | undefined>(undefined);

/**
 * Merge video lists, dropping duplicate YouTube ids while keeping the first
 * occurrence (feed order is meaningful: it reflects relevance). Local user
 * uploads (`v-`/`custom-` ids) are always preserved by id.
 */
function dedupeFeed(lists: Video[][]): Video[] {
  const seen = new Set<string>();
  const out: Video[] = [];
  for (const list of lists) {
    for (const video of list || []) {
      const key = video.youtubeId || video.id;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(video);
    }
  }
  return out;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(DEFAULT_USER);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [videos, setVideos] = useState<Video[]>(INITIAL_VIDEOS);
  const [shorts, setShorts] = useState<Video[]>(INITIAL_SHORTS);
  const [searchResults, setSearchResults] = useState<Video[]>([]);
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [currentView, setCurrentView] = useState<PageView>('home');
  const [previousView, setPreviousView] = useState<PageView>('home');
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [channels, setChannels] = useState<Channel[]>(INITIAL_CHANNELS);
  const [subscribedChannelIds, setSubscribedChannelIds] = useState<string[]>([
    'c-sebastian-tedy',
    'c-windah-basudara',
    'c-gadgetin',
    'c-kompas-tv',
  ]);
  const [likedVideoIds, setLikedVideoIds] = useState<string[]>([]);
  const [dislikedVideoIds, setDislikedVideoIds] = useState<string[]>([]);
  const [watchLaterIds, setWatchLaterIds] = useState<string[]>([]);
  const [historyVideoIds, setHistoryVideoIds] = useState<string[]>([]);
  const [savedVideosMap, setSavedVideosMap] = useState<Record<string, Video>>({});
  const [comments, setComments] = useState<Record<string, Comment[]>>(INITIAL_COMMENTS);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState<boolean>(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [resumePosition, setResumePositionState] = useState<boolean>(true);
  const [isLoadingVideos, setIsLoadingVideos] = useState<boolean>(true);
  const [isFetchingMore, setIsFetchingMore] = useState<boolean>(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [shareModalVideo, setShareModalVideo] = useState<Video | null>(null);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);

  // Initialize and load persistent user data from IndexedDB

  useEffect(() => {
    let isCancelled = false;

    const hydrateFromIndexedDB = async () => {
      try {
        const todayKey = new Date().toDateString();
        const [
          savedSubs,
          savedCustomChannels,
          savedLikes,
          savedDislikes,
          savedWatchLater,
          savedHistory,
          savedSavedVideos,
          savedDark,
          savedSearchHist,
          savedDailyVideos,
          savedDailyDate,
        ] = await Promise.all([
          getStoredItem<string[]>('subscribedChannelIds', []),
          getStoredItem<Channel[]>('channels', INITIAL_CHANNELS),
          getStoredItem<string[]>('likedVideoIds', []),
          getStoredItem<string[]>('dislikedVideoIds', []),
          getStoredItem<string[]>('watchLaterIds', []),
          getStoredItem<string[]>('historyVideoIds', []),
          getStoredItem<Record<string, Video>>('savedVideosMap', {}),
          getStoredItem<boolean | null>('isDarkMode', null),
          getStoredItem<string[]>('searchHistory', []),
          getStoredItem<Video[]>('dailyHomeVideos', []),
          getStoredItem<string>('dailyHomeDate', ''),
        ]);

        if (!isCancelled) {
          const subs = Array.isArray(savedSubs) ? savedSubs : [];
          setSubscribedChannelIds(subs);

          // Merge default channels with saved channels from IndexedDB, cleaning any legacy dummy data
          const channelMap = new Map<string, Channel>();
          INITIAL_CHANNELS.forEach((c) => channelMap.set(c.id, { ...c, isSubscribed: subs.includes(c.id) }));
          if (Array.isArray(savedCustomChannels)) {
            savedCustomChannels.forEach((c) => {
              if (c && c.id) {
                const isDummy = c.subscribers === '120K+' || c.subscribers === '100K+' || (c.banner && c.banner.includes('photo-1618005182384'));
                channelMap.set(c.id, {
                  ...c,
                  banner: isDummy ? '' : c.banner,
                  subscribers: isDummy ? '' : c.subscribers,
                  description: isDummy ? '' : c.description,
                  isSubscribed: subs.includes(c.id),
                });
              }
            });
          }
          const mergedChannels = Array.from(channelMap.values());
          setChannels(mergedChannels);

          // Proactively sync live YouTube data for any subscribed channels in the background
          if (subs.length > 0) {
            subs.forEach((subId) => {
              const matched = mergedChannels.find((c) => c.id === subId || c.title.toLowerCase() === subId.toLowerCase());
              const query = matched?.title || subId.replace(/^c-/, '');
              if (query && (!matched?.subscribers || matched.subscribers === '120K+' || !matched?.banner)) {
                fetch(`/api/youtube/channel?q=${encodeURIComponent(query)}`)
                  .then((res) => res.json())
                  .then((data) => {
                    if (data?.channel) {
                      setChannels((curr) => {
                        const idx = curr.findIndex((item) => item.id === subId || item.id === data.channel.id || item.title.toLowerCase() === data.channel.title.toLowerCase());
                        if (idx >= 0) {
                          const updated = [...curr];
                          updated[idx] = {
                            ...updated[idx],
                            ...data.channel,
                            isSubscribed: true,
                          };
                          return updated;
                        }
                        return [{ ...data.channel, isSubscribed: true }, ...curr];
                      });
                    }
                  })
                  .catch(() => {});
              }
            });
          }

          if (Array.isArray(savedLikes)) setLikedVideoIds(savedLikes);
          if (Array.isArray(savedDislikes)) setDislikedVideoIds(savedDislikes);
          if (Array.isArray(savedWatchLater)) setWatchLaterIds(savedWatchLater);
          if (Array.isArray(savedHistory)) setHistoryVideoIds(savedHistory);
          if (savedSavedVideos && typeof savedSavedVideos === 'object') setSavedVideosMap(savedSavedVideos);
          if (typeof savedDark === 'boolean') {
            setIsDarkMode(savedDark);
          } else {
            try {
              const localDark = localStorage.getItem('zenx_dark_mode');
              if (localDark === 'false') {
                setIsDarkMode(false);
              } else {
                setIsDarkMode(true);
              }
            } catch {
              setIsDarkMode(true);
            }
          }

          // Load resume-position preference
          try {
            const localResume = localStorage.getItem('zenx_resume_position');
            if (localResume !== null) {
              // Stored as JSON ("true"/"false") since the persist effect uses
              // JSON.stringify; tolerate legacy raw values too.
              setResumePositionState(JSON.parse(localResume) === true);
            }
          } catch {
            setResumePositionState(true);
          }
          if (Array.isArray(savedSearchHist)) {
            // Filter out any leftover initial mock search items
            const cleanedHistory = savedSearchHist.filter(
              (item) =>
                item &&
                typeof item === 'string' &&
                item !== 'Next.js 15 Full Course' &&
                item !== 'React Hooks' &&
                item !== 'CS50 AI' &&
                item !== 'TypeScript Crash Course'
            );
            setSearchHistory(cleanedHistory);
          }

          if (typeof window !== 'undefined') {
            setIsSidebarOpen(window.innerWidth >= 1024);
          }

          setIsHydrated(true);
        }
      } catch (e) {
        console.warn('IndexedDB initial load note:', e);
        if (!isCancelled) setIsHydrated(true);
      }
    };

    hydrateFromIndexedDB();

    return () => {
      isCancelled = true;
    };
  }, []);

  // Save changes to IndexedDB when user updates state
  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('subscribedChannelIds', subscribedChannelIds);
  }, [subscribedChannelIds, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('channels', channels);
  }, [channels, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('likedVideoIds', likedVideoIds);
  }, [likedVideoIds, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('dislikedVideoIds', dislikedVideoIds);
  }, [dislikedVideoIds, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('watchLaterIds', watchLaterIds);
  }, [watchLaterIds, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('historyVideoIds', historyVideoIds);
  }, [historyVideoIds, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('savedVideosMap', savedVideosMap);
  }, [savedVideosMap, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('isDarkMode', isDarkMode);
  }, [isDarkMode, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    setStoredItem('searchHistory', searchHistory);
  }, [searchHistory, isHydrated]);

  const addSearchHistory = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearchHistory((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
      return [trimmed, ...filtered].slice(0, 20);
    });
  }, []);

  const removeSearchHistory = useCallback((query: string) => {
    setSearchHistory((prev) => prev.filter((item) => item.toLowerCase() !== query.toLowerCase()));
  }, []);

  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
  }, []);

  // Floating PiP Miniplayer states
  const [isMiniPlayerDismissed, setIsMiniPlayerDismissed] = useState<boolean>(false);
  const [isPlayerPlaying, setIsPlayerPlaying] = useState<boolean>(true);
  const [playerCurrentTime, setPlayerCurrentTime] = useState<number>(0);
  const [playerDuration, setPlayerDuration] = useState<number>(0);

  const dismissMiniPlayer = useCallback(() => {
    setIsMiniPlayerDismissed(true);
  }, []);

  const restoreWatchPage = useCallback(() => {
    setIsMiniPlayerDismissed(false);
    setCurrentView('watch');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const togglePlayerPlay = useCallback(() => {
    setIsPlayerPlaying((prev) => !prev);
  }, []);

  // Fetch real trending YouTube shorts
  const fetchShorts = useCallback(async (query?: string, isAppend: boolean = false) => {
    try {
      const url = query && query.trim() ? `/api/youtube/shorts?q=${encodeURIComponent(query)}` : '/api/youtube/shorts';
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.results) && data.results.length > 0) {
        setShorts((prev) => {
          if (!isAppend || prev.length === 0) {
            return data.results;
          }
          const existingIds = new Set(prev.map((s) => s.id));
          const newItems = data.results.filter((r: Video) => !existingIds.has(r.id));
          return [...prev, ...newItems];
        });
      }
    } catch (e) {
      console.log('Shorts fetch notice:', e);
    }
  }, []);

  // Load initial live shorts on mount
  useEffect(() => {
    let isCancelled = false;

    const loadLiveShorts = async () => {
      try {
        const res = await fetch('/api/youtube/shorts');
        if (!res.ok || isCancelled) return;
        const data = await res.json();
        if (Array.isArray(data.results) && data.results.length > 0 && !isCancelled) {
          setShorts(data.results);
        }
      } catch (e) {
        console.log('Shorts initial fetch notice:', e);
      }
    };

    loadLiveShorts();

    return () => {
      isCancelled = true;
    };
  }, []);

  // SponsorBlock user preferences
  const [sponsorBlockSettings, setSponsorBlockSettings] = useState<SponsorBlockSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('zenx_sponsorblock_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          return {
            ...DEFAULT_SPONSORBLOCK_SETTINGS,
            ...parsed,
            categories: {
              ...DEFAULT_SPONSORBLOCK_SETTINGS.categories,
              ...(parsed.categories || {}),
            },
          };
        }
      } catch {}
    }
    return DEFAULT_SPONSORBLOCK_SETTINGS;
  });

  // Save SponsorBlock settings on update
  const updateSponsorBlockSettings = useCallback((partial: Partial<SponsorBlockSettings>) => {
    setSponsorBlockSettings((prev) => {
      const next = { ...prev, ...partial };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('zenx_sponsorblock_settings', JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }, []);

  const toggleSponsorCategory = useCallback((category: SponsorCategory) => {
    setSponsorBlockSettings((prev) => {
      const next = {
        ...prev,
        categories: {
          ...prev.categories,
          [category]: !prev.categories[category],
        },
      };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('zenx_sponsorblock_settings', JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }, []);

  // DeArrow user preferences
  const [deArrowSettings, setDeArrowSettings] = useState<DeArrowSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('zenx_dearrow_settings');
        if (saved) {
          const parsed = JSON.parse(saved);
          return {
            ...DEFAULT_DEARROW_SETTINGS,
            ...parsed,
          };
        }
      } catch {}
    }
    return DEFAULT_DEARROW_SETTINGS;
  });

  // Save DeArrow settings on update
  const updateDeArrowSettings = useCallback((partial: Partial<DeArrowSettings>) => {
    setDeArrowSettings((prev) => {
      const next = { ...prev, ...partial };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('zenx_dearrow_settings', JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }, []);

  const resetDeArrowSettings = useCallback(() => {
    setDeArrowSettings(DEFAULT_DEARROW_SETTINGS);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('zenx_dearrow_settings', JSON.stringify(DEFAULT_DEARROW_SETTINGS));
      } catch {}
    }
  }, []);

  // Sync dark mode class with HTML element
  useEffect(() => {
    // Skip until hydration completes so the default `true` state does not
    // overwrite a stored light-mode preference before it is loaded.
    if (!isHydrated) return;
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      try {
        localStorage.setItem('zenx_dark_mode', 'true');
      } catch {}
    } else {
      document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem('zenx_dark_mode', 'false');
      } catch {}
    }
  }, [isDarkMode, isHydrated]);

  // Persist resume-position preference
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem('zenx_resume_position', JSON.stringify(resumePosition));
    } catch {}
  }, [resumePosition]);

  const setResumePosition = useCallback((value: boolean) => {
    setResumePositionState(value);
  }, []);

  const toggleResumePosition = useCallback(() => {
    setResumePositionState((prev) => !prev);
  }, []);

  // Load and auto-update live YouTube recommendations for Home feed
  const recommendationPageRef = useRef<number>(1);
  const feedExhaustedRef = useRef<boolean>(false);
  const [hasMoreVideos, setHasMoreVideos] = useState<boolean>(true);
  const trendingControllerRef = useRef<AbortController | null>(null);

  // Local viewing history (titles) biases the general home feed without making
  // the feed callbacks depend on history state (which would refetch on every
  // video watched).
  const historyIdsRef = useRef<string[]>([]);
  const savedVideosRef = useRef<Record<string, Video>>({});
  useEffect(() => {
    historyIdsRef.current = historyVideoIds;
  }, [historyVideoIds]);
  useEffect(() => {
    savedVideosRef.current = savedVideosMap;
  }, [savedVideosMap]);

  const interestParam = useCallback(() => {
    const titles = historyIdsRef.current
      .slice(0, 3)
      .map((id) => savedVideosRef.current[id]?.title || '')
      .filter(Boolean);
    return titles.length > 0 ? `&interests=${encodeURIComponent(titles.join('|'))}` : '';
  }, []);

  const fetchTrendingVideos = useCallback(async (isSilent = false, category?: string, forceRefresh = false) => {
    if (!isSilent) setIsLoadingVideos(true);

    // Cancel a superseded feed request (category switches / refresh).
    trendingControllerRef.current?.abort();
    const controller = new AbortController();
    trendingControllerRef.current = controller;

    try {
      const catParam = category && category !== 'All' ? `&category=${encodeURIComponent(category)}` : '';
      const refreshParam = forceRefresh ? '&refresh=true' : '';
      const res = await fetch(
        `/api/youtube/trending?page=1${catParam}${refreshParam}${interestParam()}`,
        { signal: controller.signal }
      );
      if (!res.ok) {
        // Keep the existing feed on failure, but never fail silently.
        setFeedError('Could not refresh recommendations. Showing the last loaded feed.');
        return;
      }
      const data = await res.json();
      if (Array.isArray(data.results) && data.results.length > 0) {
        const freshTrending: Video[] = data.results as Video[];
        recommendationPageRef.current = 1;
        feedExhaustedRef.current = data.hasMore === false;
        setHasMoreVideos(data.hasMore !== false);
        setFeedError(null);
        setVideos((prev) => {
          // Keep user custom uploads; everything else comes from the live feed.
          const userUploads = prev.filter((v) => v.id.startsWith('v-') || v.id.startsWith('custom-'));
          return dedupeFeed([userUploads, freshTrending]);
        });
      } else {
        setFeedError(
          data?.error || 'No recommendations available right now. Try another category or refresh.'
        );
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') console.log('Home feed sync notice:', e);
    } finally {
      if (!isSilent) setIsLoadingVideos(false);
    }
  }, [interestParam]);

  // Load more recommendations for infinite scroll / Load more
  const loadMoreVideos = useCallback(async () => {
    if (isFetchingMore) return;
    if (feedExhaustedRef.current) return;

    setIsFetchingMore(true);
    try {
      const nextPage = recommendationPageRef.current + 1;
      const catParam =
        selectedCategory && selectedCategory !== 'All'
          ? `&category=${encodeURIComponent(selectedCategory)}`
          : '';
      const res = await fetch(
        `/api/youtube/trending?page=${nextPage}${catParam}${interestParam()}`
      );
      if (!res.ok) {
        setFeedError('Could not load more recommendations. Tap to retry.');
        return;
      }
      const data = await res.json();
      const incoming: Video[] = Array.isArray(data.results) ? data.results : [];

      if (incoming.length === 0 || data.hasMore === false) {
        feedExhaustedRef.current = true;
        setHasMoreVideos(false);
      }

      if (incoming.length > 0) {
        recommendationPageRef.current = nextPage;
        setFeedError(null);
        setVideos((prev) => dedupeFeed([prev, incoming]));
      }
    } catch (err) {
      console.warn('Error loading more recommendations:', err);
    } finally {
      setIsFetchingMore(false);
    }
  }, [isFetchingMore, selectedCategory, interestParam]);

  // Fetch fresh recommendations on mount and sync periodically (every 5 minutes)
  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(() => {
      if (isMounted) {
        // Initial load is NOT silent: it owns the loading skeleton and the
        // initial isLoadingVideos flag.
        fetchTrendingVideos(false, undefined, true);
      }
    }, 0);

    const interval = setInterval(() => {
      if (isMounted) {
        // Background refresh: silent so the existing feed stays on screen, and
        // no force-refresh so the server's 10-minute pool cache absorbs it.
        fetchTrendingVideos(true);
      }
    }, 5 * 60 * 1000);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      clearInterval(interval);
      trendingControllerRef.current?.abort();
    };
  }, [fetchTrendingVideos]);

  // Live YouTube search function
  const searchRequestIdRef = useRef<number>(0);
  const searchCacheRef = useRef<Map<string, Video[]>>(new Map());

  const searchYouTube = useCallback(async (query: string): Promise<Video[]> => {
    const trimmed = query.trim();
    if (!trimmed) return [];

    // Session cache: repeat searches (back/forward, re-typing) are instant.
    const cacheKey = trimmed.toLowerCase();
    const cachedResults = searchCacheRef.current.get(cacheKey);
    if (cachedResults) {
      setSearchResults(cachedResults);
      return cachedResults;
    }

    // Skip responses from superseded queries (fast typing race).
    const requestId = ++searchRequestIdRef.current;
    setIsLoadingVideos(true);

    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(trimmed)}`);
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      const results: Video[] = Array.isArray(data.results) ? data.results : [];

      if (requestId !== searchRequestIdRef.current) {
        return results; // a newer search is in flight; do not overwrite its state
      }

      searchCacheRef.current.set(cacheKey, results);
      if (searchCacheRef.current.size > 50) {
        const oldest = searchCacheRef.current.keys().next().value;
        if (oldest !== undefined) searchCacheRef.current.delete(oldest);
      }

      setSearchResults(results);

      // Merge into master video list so all actions (Watch, Like, History) seamlessly work
      setVideos((prev) => {
        const existingIds = new Set(prev.map((v) => v.id));
        const newItems = results.filter((r) => !existingIds.has(r.id));
        return [...prev, ...newItems];
      });

      return results;
    } catch (err) {
      console.error('Failed to perform YouTube search:', err);
      return [];
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setIsLoadingVideos(false);
      }
    }
  }, []);

  // Effect to automatically search YouTube whenever searchQuery changes
  const lastSearchedRef = useRef<string>('');
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      const resetTimer = setTimeout(() => setSearchResults([]), 0);
      lastSearchedRef.current = '';
      return () => clearTimeout(resetTimer);
    }

    if (trimmed === lastSearchedRef.current) return;
    lastSearchedRef.current = trimmed;

    // Immediately trigger loading state so skeletons show rather than temporary empty state
    setIsLoadingVideos(true);

    const timer = setTimeout(() => {
      searchYouTube(trimmed);
    }, 100);

    return () => clearTimeout(timer);
  }, [searchQuery, searchYouTube]);

  // Category changes reload the feed from the live recommendation engine.
  // This is the single owner of category fetches (CategoryBar only sets state).
  const lastCategoryRef = useRef<string>('All');
  useEffect(() => {
    if (!isHydrated || searchQuery.trim()) return;
    if (selectedCategory === lastCategoryRef.current) return;
    lastCategoryRef.current = selectedCategory;

    fetchTrendingVideos(false, selectedCategory, true);
  }, [selectedCategory, searchQuery, isHydrated, fetchTrendingVideos]);

  const signInDemoUser = () => {
    setUser(DEFAULT_USER);
    setIsLoginModalOpen(false);
  };

  const signOut = () => {
    setUser(null);
    setIsLoginModalOpen(false);
  };

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => !prev);
  };

  const toggleDarkMode = () => {
    setIsDarkMode((prev) => !prev);
  };

  const playVideoById = (id: string, fallbackVideo?: Video) => {
    // Search in savedVideosMap, videos, shorts, searchResults, or use provided fallback
    let found: Video | undefined = savedVideosMap[id] || videos.find((v) => v.id === id);
    if (!found) {
      found = shorts.find((s) => s.id === id);
    }
    if (!found) {
      found = searchResults.find((v) => v.id === id);
    }
    if (!found && fallbackVideo && fallbackVideo.id === id) {
      found = fallbackVideo;
      setVideos((prev) => [fallbackVideo, ...prev]);
    }

    if (!found && id.startsWith('yt-')) {
      const ytId = id.replace(/^yt-/, '');
      found = {
        id,
        youtubeId: ytId,
        title: 'YouTube Video',
        description: 'Watch video seamlessly on ZenX Tube.',
        channelTitle: 'YouTube Creator',
        channelId: `c-${ytId}`,
        channelAvatar: `https://picsum.photos/seed/${ytId}/100/100`,
        subscriberCount: '100K',
        verified: true,
        thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        views: 25000,
        likes: 1200,
        dislikes: 10,
        uploadedAt: 'Recently',
        duration: '10:00',
        category: 'YouTube',
        tags: ['YouTube', 'Video'],
        commentsCount: 24,
      };
      setVideos((prev) => [found!, ...prev]);
    }

    if (found) {
      if (activeVideo?.id !== id) {
        setPlayerCurrentTime(0);
      }
      setActiveVideo(found);
      setIsMiniPlayerDismissed(false);
      setIsPlayerPlaying(true);
      setCurrentView('watch');
      
      // Save video object to persistent map
      setSavedVideosMap((prev) => ({
        ...prev,
        [id]: found!,
      }));

      // Add to history (newest first)
      setHistoryVideoIds((prev) => {
        const filtered = prev.filter((item) => item !== id);
        return [id, ...filtered];
      });
      // Increment view count
      setVideos((prev) =>
        prev.map((v) => (v.id === id ? { ...v, views: v.views + 1 } : v))
      );
      // Scroll to top
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const playDirectYouTubeVideo = async (input: string) => {
    if (!input.trim()) return;
    setIsLoadingVideos(true);
    try {
      const res = await fetch(`/api/youtube/search?q=${encodeURIComponent(input.trim())}`);
      const data = await res.json();
      if (Array.isArray(data.results) && data.results.length > 0) {
        const targetVideo = data.results[0];
        setVideos((prev) => {
          const exists = prev.some((v) => v.id === targetVideo.id);
          return exists ? prev : [targetVideo, ...prev];
        });
        if (activeVideo?.id !== targetVideo.id) {
          setPlayerCurrentTime(0);
        }
        setActiveVideo(targetVideo);
        setIsMiniPlayerDismissed(false);
        setIsPlayerPlaying(true);
        setCurrentView('watch');
        setHistoryVideoIds((prev) => [targetVideo.id, ...prev.filter((id) => id !== targetVideo.id)]);
      }
    } catch (e) {
      console.error('Failed to play direct YouTube link:', e);
    } finally {
      setIsLoadingVideos(false);
    }
  };

  const addNewVideo = (
    newVid: Omit<Video, 'id' | 'views' | 'likes' | 'dislikes' | 'uploadedAt' | 'commentsCount'>
  ) => {
    const newVideoItem: Video = {
      ...newVid,
      id: `v-${Date.now()}`,
      views: 1,
      likes: 1,
      dislikes: 0,
      uploadedAt: 'Just now',
      commentsCount: 0,
    };
    setVideos((prev) => [newVideoItem, ...prev]);
    setIsUploadModalOpen(false);
  };

  const toggleSubscribe = (channelId: string) => {
    if (!channelId) return;

    let willBeSubscribed = false;

    setSubscribedChannelIds((prev) => {
      const exists = prev.includes(channelId);
      willBeSubscribed = !exists;
      const next = exists ? prev.filter((id) => id !== channelId) : [...prev, channelId];
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('zenx_subscribedChannelIds', JSON.stringify(next));
          localStorage.setItem('zenx_subscriptions', JSON.stringify(next));
        } catch {}
      }
      setStoredItem('subscribedChannelIds', next);
      return next;
    });

    setChannels((prev) => {
      const existingIndex = prev.findIndex(
        (c) => c.id === channelId || c.title.toLowerCase() === channelId.toLowerCase()
      );

      let nextChannels: Channel[];
      if (existingIndex >= 0) {
        nextChannels = prev.map((c, i) =>
          i === existingIndex ? { ...c, isSubscribed: !c.isSubscribed } : c
        );
      } else {
        // Find matching video or active context to synthesize channel
        const matchingVideo =
          videos.find((v) => v.channelId === channelId || v.channelTitle.toLowerCase() === channelId.toLowerCase()) ||
          (activeVideo && (activeVideo.channelId === channelId || activeVideo.channelTitle.toLowerCase() === channelId.toLowerCase()) ? activeVideo : null);

        const cleanTitle = matchingVideo?.channelTitle || channelId.replace(/^c-/, '');
        const newChannel: Channel = {
          id: channelId,
          title: cleanTitle,
          avatar:
            matchingVideo?.channelAvatar ||
            `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanTitle)}&backgroundColor=e11d48,2563eb,d97706`,
          banner: '',
          handle: `@${cleanTitle.replace(/\s+/g, '').toLowerCase()}`,
          subscribers: matchingVideo?.subscriberCount || '',
          verified: matchingVideo?.verified ?? true,
          isSubscribed: true,
          videosCount: 0,
          description: '',
          joinedDate: 'Bergabung di YouTube',
          viewsCount: '',
        };
        nextChannels = [newChannel, ...prev];

        // Background live fetch for real YouTube subscribers and banner
        fetch(`/api/youtube/channel?q=${encodeURIComponent(cleanTitle || channelId)}`)
          .then((res) => res.json())
          .then((data) => {
            if (data?.channel) {
              setChannels((curr) => {
                const idx = curr.findIndex((item) => item.id === channelId || item.id === data.channel.id || item.title.toLowerCase() === data.channel.title.toLowerCase());
                if (idx >= 0) {
                  const updated = [...curr];
                  updated[idx] = {
                    ...updated[idx],
                    ...data.channel,
                    isSubscribed: true,
                  };
                  return updated;
                }
                return [{ ...data.channel, isSubscribed: true }, ...curr];
              });
            }
          })
          .catch(() => {});
      }

      setStoredItem('channels', nextChannels);
      return nextChannels;
    });

    setActiveChannel((prev) => {
      if (prev && (prev.id === channelId || prev.title.toLowerCase() === channelId.toLowerCase())) {
        return { ...prev, isSubscribed: !prev.isSubscribed };
      }
      return prev;
    });
  };

  const toggleLikeVideo = (videoId: string, videoObj?: Video) => {
    const isLiked = likedVideoIds.includes(videoId);
    if (isLiked) {
      setLikedVideoIds((prev) => prev.filter((id) => id !== videoId));
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, likes: Math.max(0, v.likes - 1) } : v))
      );
    } else {
      setLikedVideoIds((prev) => [videoId, ...prev.filter((id) => id !== videoId)]);
      setDislikedVideoIds((prev) => prev.filter((id) => id !== videoId));
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, likes: v.likes + 1 } : v))
      );

      // Save video object to persistent map
      const target =
        videoObj ||
        (activeVideo && activeVideo.id === videoId ? activeVideo : null) ||
        videos.find((v) => v.id === videoId) ||
        shorts.find((s) => s.id === videoId) ||
        searchResults.find((s) => s.id === videoId) ||
        savedVideosMap[videoId];

      if (target) {
        setSavedVideosMap((prev) => ({ ...prev, [videoId]: target }));
      }
    }
  };

  const toggleDislikeVideo = (videoId: string) => {
    const isDisliked = dislikedVideoIds.includes(videoId);
    if (isDisliked) {
      setDislikedVideoIds((prev) => prev.filter((id) => id !== videoId));
    } else {
      setDislikedVideoIds((prev) => [...prev, videoId]);
      setLikedVideoIds((prev) => prev.filter((id) => id !== videoId));
    }
  };

  const toggleWatchLater = (videoId: string, videoObj?: Video) => {
    setWatchLaterIds((prev) => {
      if (prev.includes(videoId)) {
        return prev.filter((id) => id !== videoId);
      }
      return [videoId, ...prev.filter((id) => id !== videoId)];
    });

    const target =
      videoObj ||
      (activeVideo && activeVideo.id === videoId ? activeVideo : null) ||
      videos.find((v) => v.id === videoId) ||
      shorts.find((s) => s.id === videoId) ||
      searchResults.find((s) => s.id === videoId) ||
      savedVideosMap[videoId];

    if (target) {
      setSavedVideosMap((prev) => ({ ...prev, [videoId]: target }));
    }
  };

  const removeWatchLater = (videoId: string) => {
    setWatchLaterIds((prev) => prev.filter((id) => id !== videoId));
  };

  const removeHistoryItem = (videoId: string) => {
    setHistoryVideoIds((prev) => prev.filter((id) => id !== videoId));
  };

  const clearHistory = () => {
    setHistoryVideoIds([]);
  };

  const addComment = (videoId: string, text: string) => {
    if (!text.trim()) return;
    const newComment: Comment = {
      id: `comm-${Date.now()}`,
      videoId,
      authorName: user?.name || 'Guest User',
      authorAvatar: user?.avatar || '/friends/saddam.jpg',
      text: text.trim(),
      likes: 0,
      createdAt: 'Just now',
    };

    setComments((prev) => ({
      ...prev,
      [videoId]: [newComment, ...(prev[videoId] || [])],
    }));

    setVideos((prev) =>
      prev.map((v) => (v.id === videoId ? { ...v, commentsCount: v.commentsCount + 1 } : v))
    );
  };

  const toggleCommentLike = (videoId: string, commentId: string) => {
    setComments((prev) => {
      const vidComments = prev[videoId] || [];
      const updated = vidComments.map((c) => {
        if (c.id === commentId) {
          const isLiked = c.isLiked;
          return {
            ...c,
            isLiked: !isLiked,
            likes: isLiked ? c.likes - 1 : c.likes + 1,
          };
        }
        return c;
      });
      return { ...prev, [videoId]: updated };
    });
  };

  const updateChannelInState = useCallback((updated: Channel) => {
    if (!updated || !updated.id) return;
    setChannels((prev) => {
      const index = prev.findIndex((c) => c.id === updated.id || c.title.toLowerCase() === updated.title.toLowerCase());
      if (index >= 0) {
        const next = [...prev];
        next[index] = { ...next[index], ...updated };
        return next;
      }
      return [updated, ...prev];
    });

    setActiveChannel((prev) => {
      if (prev && (prev.id === updated.id || prev.title.toLowerCase() === updated.title.toLowerCase())) {
        return { ...prev, ...updated };
      }
      return prev;
    });
  }, []);

  const openChannel = useCallback(
    (
      channelOrTitle: Channel | string,
      fallbackAvatar?: string,
      channelId?: string,
      handle?: string
    ) => {
      let matchedChannel: Channel | null = null;
      if (typeof channelOrTitle === 'object' && channelOrTitle !== null) {
        matchedChannel = channelOrTitle;
      } else {
        const titleOrId = String(channelOrTitle).trim();
        const candidateId = channelId || (titleOrId.startsWith('c-') || titleOrId.startsWith('UC') ? titleOrId : '');
        
        matchedChannel =
          channels.find(
            (c) =>
              (candidateId && c.id === candidateId) ||
              c.id === titleOrId ||
              c.title.toLowerCase() === titleOrId.toLowerCase() ||
              (c.handle && c.handle.toLowerCase() === titleOrId.toLowerCase()) ||
              (handle && c.handle && c.handle.toLowerCase() === handle.toLowerCase())
          ) || null;

        if (!matchedChannel) {
          const cleanTitle = titleOrId.replace(/^c-/, '');
          const finalHandle = handle || `@${cleanTitle.replace(/\s+/g, '').toLowerCase()}`;
          const finalId = channelId || `c-${cleanTitle.replace(/\s+/g, '-').toLowerCase()}`;

          // Find if we have subscriber info from an existing video
          const matchingVideo =
            videos.find((v) => v.channelId === finalId || v.channelTitle.toLowerCase() === cleanTitle.toLowerCase()) ||
            (activeVideo && (activeVideo.channelId === finalId || activeVideo.channelTitle.toLowerCase() === cleanTitle.toLowerCase()) ? activeVideo : null);
          
          matchedChannel = {
            id: finalId,
            title: cleanTitle,
            avatar:
              fallbackAvatar ||
              matchingVideo?.channelAvatar ||
              `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(cleanTitle)}&backgroundColor=e11d48,2563eb,d97706`,
            banner: '',
            handle: finalHandle,
            subscribers: matchingVideo?.subscriberCount || '',
            verified: matchingVideo?.verified ?? true,
            isSubscribed: subscribedChannelIds.includes(finalId),
            videosCount: 0,
            description: '',
            joinedDate: 'Bergabung di YouTube',
            viewsCount: '',
          };
          setChannels((prev) => [matchedChannel!, ...prev]);
        }
      }

      // Sync subscribed state with subscribedChannelIds
      if (matchedChannel) {
        matchedChannel = {
          ...matchedChannel,
          isSubscribed: subscribedChannelIds.includes(matchedChannel.id),
        };

        // Proactively fetch live YouTube channel details in background
        const query = matchedChannel.handle || matchedChannel.title || matchedChannel.id;
        fetch(`/api/youtube/channel?q=${encodeURIComponent(query)}`)
          .then((res) => res.json())
          .then((data) => {
            if (data?.channel) {
              const liveChannel: Channel = {
                ...matchedChannel,
                ...data.channel,
                isSubscribed: subscribedChannelIds.includes(matchedChannel!.id),
              };
              updateChannelInState(liveChannel);
            }
          })
          .catch(() => {});
      }

      setActiveChannel(matchedChannel);
      setPreviousView(currentView);
      setCurrentView('channel');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [channels, currentView, subscribedChannelIds, videos, activeVideo, updateChannelInState]
  );

  const minimizeWatchToPopUp = useCallback(() => {
    if (currentView === 'watch') {
      setIsMiniPlayerDismissed(false);
      setCurrentView(previousView === 'watch' ? 'home' : previousView);
    }
  }, [currentView, previousView]);

  // Compute dynamic notifications from subscribed channels
  const notifications: NotificationItem[] = useMemo(() => {
    if (subscribedChannelIds.length === 0) {
      return [];
    }

    const allContent = [...videos, ...shorts, ...Object.values(savedVideosMap)];
    const subscribedContent = allContent.filter((item) => {
      if (!item || !item.id) return false;
      const notifId = `notif-${item.id}`;
      if (dismissedNotificationIds.includes(notifId) || dismissedNotificationIds.includes(item.id)) {
        return false;
      }
      const chId = item.channelId;
      const chTitle = item.channelTitle?.toLowerCase();
      return subscribedChannelIds.some(
        (subId) => subId === chId || (chTitle && subId.toLowerCase() === chTitle)
      );
    });

    const readSet = new Set(readNotificationIds);

    return subscribedContent.slice(0, 25).map((item) => {
      const isVT = item.duration === 'Shorts' || item.category === 'Shorts' || item.tags?.includes('Shorts');
      const notifId = `notif-${item.id}`;
      return {
        id: notifId,
        title: isVT
          ? `${item.channelTitle} mengupload VT (Shorts) baru: "${item.title}"`
          : `${item.channelTitle} mengupload video baru: "${item.title}"`,
        channelName: item.channelTitle,
        channelAvatar: item.channelAvatar,
        channelId: item.channelId,
        timeAgo: item.uploadedAt || 'Baru saja',
        thumbnail: item.thumbnailUrl,
        isRead: readSet.has(notifId) || readSet.has(item.id),
        videoId: item.id,
        type: isVT ? ('shorts' as const) : ('video' as const),
      };
    });
  }, [subscribedChannelIds, videos, shorts, savedVideosMap, readNotificationIds, dismissedNotificationIds]);

  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  const markNotificationsAsRead = useCallback(() => {
    setReadNotificationIds((prev) => {
      const currentIds = notifications.map((n) => n.id);
      return Array.from(new Set([...prev, ...currentIds]));
    });
  }, [notifications]);

  const markNotificationAsRead = useCallback((id: string) => {
    setReadNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const removeNotification = useCallback((id: string) => {
    setDismissedNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const clearAllNotifications = useCallback(() => {
    setDismissedNotificationIds((prev) => {
      const currentIds = notifications.map((n) => n.id);
      return Array.from(new Set([...prev, ...currentIds]));
    });
  }, [notifications]);

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        signInDemoUser,
        signOut,
        isLoginModalOpen,
        setIsLoginModalOpen,
        videos,
        shorts,
        fetchShorts,
        searchResults,
        activeVideo,
        setActiveVideo,
        playVideoById,
        playDirectYouTubeVideo,
        addNewVideo,
        searchYouTube,
        isMiniPlayerDismissed,
        dismissMiniPlayer,
        restoreWatchPage,
        isPlayerPlaying,
        setIsPlayerPlaying,
        togglePlayerPlay,
        playerCurrentTime,
        setPlayerCurrentTime,
        playerDuration,
        setPlayerDuration,
        currentView,
        setCurrentView,
        previousView,
        setPreviousView,
        activeChannel,
        setActiveChannel,
        openChannel,
        updateChannelInState,
        minimizeWatchToPopUp,
        selectedCategory,
        setSelectedCategory,
        searchQuery,
        setSearchQuery,
        searchHistory,
        addSearchHistory,
        removeSearchHistory,
        clearSearchHistory,
        channels,
        subscribedChannelIds,
        toggleSubscribe,
        likedVideoIds,
        dislikedVideoIds,
        toggleLikeVideo,
        toggleDislikeVideo,
        watchLaterIds,
        toggleWatchLater,
        removeWatchLater,
        historyVideoIds,
        removeHistoryItem,
        clearHistory,
        savedVideosMap,
        comments,
        addComment,
        toggleCommentLike,
        isSidebarOpen,
        setIsSidebarOpen,
        toggleSidebar,
        isDarkMode,
        setIsDarkMode,
        toggleDarkMode,
        isVoiceModalOpen,
        setIsVoiceModalOpen,
        isMobileSearchOpen,
        setIsMobileSearchOpen,
        isUploadModalOpen,
        setIsUploadModalOpen,
        isLoadingVideos,
        setIsLoadingVideos,
        fetchTrendingVideos,
        loadMoreVideos,
        isFetchingMore,
        hasMoreVideos,
        feedError,
        shareModalVideo,
        setShareModalVideo,
        notifications,
        unreadNotificationCount,
        markNotificationsAsRead,
        markNotificationAsRead,
        removeNotification,
        clearAllNotifications,
        sponsorBlockSettings,
        setSponsorBlockSettings,
        updateSponsorBlockSettings,
        toggleSponsorCategory,
        deArrowSettings,
        setDeArrowSettings,
        updateDeArrowSettings,
        resetDeArrowSettings,
        resumePosition,
        setResumePosition,
        toggleResumePosition,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
