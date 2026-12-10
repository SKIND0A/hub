import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronsUpDown,
  Clapperboard,
  Crosshair,
  Dices,
  EyeOff,
  Film,
  Flame,
  Gamepad2,
  LayoutGrid,
  List,
  LogOut,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Tv,
  UserCircle2,
  UserCog,
} from 'lucide-react';
import { api } from './api/client';
import {
  CATEGORY_LIST,
  VISIBLE_CATEGORIES,
  type CategoryStats,
  type HubOverviewResponse,
  type MediaCategory,
  type MediaItemWithDetails,
  type PublicUser,
} from './types/media';
import { THEME_PRESETS, type LayoutMode } from './types/appearance';
import { useAppearance } from './hooks/useAppearance';
import { useDesktopHoverPreview } from './hooks/useDesktopHoverPreview';
import { LoginView } from './components/LoginView';
import { HubOverview } from './components/HubOverview';
import { MediaTable, type SortMode } from './components/MediaTable';
import { MediaPosterGrid } from './components/MediaPosterGrid';
import { MediaPreviewCard } from './components/MediaPreviewCard';
import { AddMediaModal } from './components/AddMediaModal';
import { ManageUsersModal } from './components/ManageUsersModal';
import { ProfileModal } from './components/ProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { UserSignatureIcon } from './components/UserBadge';
import { PosterArtwork } from './components/PosterArtwork';
import { InfiniteScrollFooter } from './components/InfiniteScrollFooter';
import { getEffectiveReleaseYear } from './utils/mediaHelpers';

const INITIAL_VISIBLE_ITEMS = 20;
const LOAD_MORE_STEP = 30;

const CATEGORY_ICONS: Record<MediaCategory, typeof Film> = {
  MOVIE: Film,
  SERIES: Tv,
  ANIME: Sparkles,
  CARTOON: Clapperboard,
  GAME: Gamepad2,
  BOOK: BookOpen,
};

const QUICK_LAYOUT_BUTTONS: Array<{
  id: LayoutMode;
  label: string;
  icon: typeof Table2;
}> = [
  { id: 'table', label: 'Таблица', icon: Table2 },
  { id: 'grid', label: 'Постеры', icon: LayoutGrid },
  { id: 'compact', label: 'Компакт', icon: List },
];

function roundOneDecimal(val: number): number {
  return Math.round(val * 10) / 10;
}

function recalculateTree(
  items: MediaItemWithDetails[],
  users: PublicUser[],
  category: MediaCategory,
): { items: MediaItemWithDetails[]; stats: CategoryStats } {
  const recalcLeaf = (item: MediaItemWithDetails): MediaItemWithDetails => {
    const scores = users
      .map((u) => item.statuses[u.id]?.score)
      .filter((s): s is number => typeof s === 'number');
    const avg =
      scores.length > 0
        ? roundOneDecimal(scores.reduce((a, b) => a + b, 0) / scores.length)
        : null;
    return {
      ...item,
      averageScore: avg,
      ratedCount: scores.length,
      hasEleven: scores.some((s) => s === 11),
      isUnwatchedByAll: scores.length === 0,
    };
  };

  const nextItems = items.map((item) => {
    if (!item.isGroup) return recalcLeaf(item);
    const nextParts = item.parts.map(recalcLeaf);
    const sagaUserAggregates: MediaItemWithDetails['sagaUserAggregates'] = {};
    const allScores: number[] = [];
    let anyEleven = false;

    for (const user of users) {
      const userScores = nextParts
        .map((p) => p.statuses[user.id]?.score)
        .filter((s): s is number => typeof s === 'number');
      const hasEleven = userScores.some((s) => s === 11);
      if (hasEleven) anyEleven = true;
      sagaUserAggregates[user.id] = {
        userId: user.id,
        averageScore:
          userScores.length > 0
            ? roundOneDecimal(userScores.reduce((a, b) => a + b, 0) / userScores.length)
            : null,
        ratedCount: userScores.length,
        totalParts: nextParts.length,
        hasEleven,
      };
      allScores.push(...userScores);
    }

    const overallAvg =
      allScores.length > 0
        ? roundOneDecimal(allScores.reduce((a, b) => a + b, 0) / allScores.length)
        : null;

    return {
      ...item,
      parts: nextParts,
      sagaUserAggregates,
      averageScore: overallAvg,
      ratedCount: allScores.length,
      hasEleven: anyEleven,
      isUnwatchedByAll: allScores.length === 0,
    };
  });

  const scorable = nextItems.flatMap((i) => (i.isGroup ? i.parts : [i]));
  const rated = scorable.filter((u) => u.averageScore !== null);
  const clubAverage =
    rated.length > 0
      ? roundOneDecimal(rated.reduce((a, u) => a + (u.averageScore ?? 0), 0) / rated.length)
      : null;

  return {
    items: nextItems,
    stats: {
      category,
      topLevelCount: nextItems.length,
      totalEntitiesCount: scorable.length,
      sagaCount: nextItems.filter((i) => i.isGroup).length,
      clubAverage,
      masterpieceCount: scorable.filter((u) => u.hasEleven).length,
      unwatchedCount: scorable.filter((u) => u.isUnwatchedByAll).length,
    },
  };
}

export default function App() {
  const { settings, updateSettings, resetSettings } = useAppearance();

  // Auth state
  const [booting, setBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);

  // Navigation & view state
  const [viewMode, setViewMode] = useState<'table' | 'hub'>('table');
  const [activeCategory, setActiveCategory] = useState<MediaCategory>('MOVIE');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  // Data state
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [items, setItems] = useState<MediaItemWithDetails[]>([]);
  const [stats, setStats] = useState<CategoryStats | null>(null);
  const [categoryCounts, setCategoryCounts] = useState<Record<MediaCategory, number>>({
    MOVIE: 0,
    SERIES: 0,
    ANIME: 0,
    CARTOON: 0,
    GAME: 0,
    BOOK: 0,
  });
  const [hubData, setHubData] = useState<HubOverviewResponse | null>(null);
  const [loadingCategory, setLoadingCategory] = useState(false);
  const [loadingHub, setLoadingHub] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  // Filter, sort & saga state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [onlyUnwatched, setOnlyUnwatched] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_ITEMS);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreTimerRef = useRef<number | null>(null);
  const [expandedSagas, setExpandedSagas] = useState<Record<string, boolean>>({});
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);
  const [pendingScrollId, setPendingScrollId] = useState<string | null>(null);

  // Roulette state
  const [rouletteIndex, setRouletteIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);

  // Desktop 0.5s hover preview card state
  const hoverPreview = useDesktopHoverPreview();

  const previewItem = useMemo(() => {
    if (!hoverPreview.renderedItemId) return null;
    for (const item of items) {
      if (item.id === hoverPreview.renderedItemId) return item;
      if (item.isGroup) {
        const part = item.parts.find((p) => p.id === hoverPreview.renderedItemId);
        if (part) return part;
      }
    }
    return null;
  }, [items, hoverPreview.renderedItemId]);

  useEffect(() => {
    if (
      viewMode !== 'table' ||
      addModalOpen ||
      settingsModalOpen ||
      usersModalOpen ||
      profileModalOpen
    ) {
      hoverPreview.hideNow();
    }
  }, [
    viewMode,
    activeCategory,
    addModalOpen,
    settingsModalOpen,
    usersModalOpen,
    profileModalOpen,
    hoverPreview.hideNow,
  ]);

  const loadCategory = useCallback(async (category: MediaCategory) => {
    setLoadingCategory(true);
    try {
      const res = await api.getCategoryView(category);
      setUsers(res.users);
      setItems(res.items);
      setStats(res.stats);
      setCategoryCounts(res.categoryCounts);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Не удалось загрузить данные');
    } finally {
      setLoadingCategory(false);
    }
  }, []);

  const loadHub = useCallback(async () => {
    setLoadingHub(true);
    try {
      const res = await api.getHubOverview();
      setHubData(res);
      setUsers(res.users);
      setCategoryCounts((prev) => {
        const next = { ...prev };
        for (const cat of res.categories) {
          next[cat.category] = cat.count;
        }
        return next;
      });
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Не удалось загрузить обзор');
    } finally {
      setLoadingHub(false);
    }
  }, []);

  // Initial auth bootstrap
  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const { user: me } = await api.getMe();
        if (!cancelled) {
          setCurrentUser(me);
        }
      } catch {
        // Ignore initial errors; login screen handles retry
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load data when authenticated or switching category/view
  useEffect(() => {
    if (!currentUser) return;
    if (viewMode === 'table') {
      void loadCategory(activeCategory);
    } else {
      void loadHub();
    }
  }, [currentUser, viewMode, activeCategory, loadCategory, loadHub]);

  // Clear filters & reset page when switching category
  const handleSwitchCategory = (cat: MediaCategory, highlightId?: string) => {
    setActiveCategory(cat);
    setViewMode('table');
    setSearchQuery('');
    setSelectedGenres([]);
    setOnlyUnwatched(false);
    setVisibleCount(INITIAL_VISIBLE_ITEMS);
    setRouletteIndex(0);
    if (highlightId) {
      setPendingScrollId(highlightId);
    }
  };

  // Dynamic genres from items in current category
  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      item.genreList.forEach((g) => set.add(g));
      item.parts.forEach((p) => p.genreList.forEach((g) => set.add(g)));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [items]);

  // Unwatched pool for Roulette in active category
  const unwatchedPool = useMemo(() => {
    return items
      .flatMap((item) => (item.isGroup ? item.parts : [item]))
      .filter((u) => u.isUnwatchedByAll);
  }, [items]);

  const currentRoulettePick =
    unwatchedPool.length > 0 ? unwatchedPool[rouletteIndex % unwatchedPool.length] : null;

  const handleSpinRoulette = () => {
    if (unwatchedPool.length <= 1 || spinning) return;
    setSpinning(true);
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks++;
      setRouletteIndex((prev) => (prev + 1) % unwatchedPool.length);
      if (ticks >= 9) {
        window.clearInterval(timer);
        setRouletteIndex(Math.floor(Math.random() * unwatchedPool.length));
        setSpinning(false);
      }
    }, 65);
  };

  const handleJumpToRoulettePick = () => {
    if (!currentRoulettePick) return;
    setSearchQuery('');
    setSelectedGenres([]);
    setOnlyUnwatched(false);
    if (currentRoulettePick.parentId) {
      setExpandedSagas((prev) => ({ ...prev, [currentRoulettePick.parentId!]: true }));
    }
    setPendingScrollId(currentRoulettePick.id);
  };

  // Filtered and sorted rows
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matchesSearch = (item: MediaItemWithDetails): boolean => {
      if (!q) return true;
      const inSelf =
        item.title.toLowerCase().includes(q) ||
        (item.originalTitle?.toLowerCase().includes(q) ?? false) ||
        String(item.releaseYear ?? '').includes(q);
      if (inSelf) return true;
      return item.parts.some(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          (p.originalTitle?.toLowerCase().includes(q) ?? false) ||
          String(p.releaseYear ?? '').includes(q),
      );
    };

    const matchesGenres = (item: MediaItemWithDetails): boolean => {
      if (selectedGenres.length === 0) return true;
      const allItemGenres = new Set([
        ...item.genreList,
        ...item.parts.flatMap((p) => p.genreList),
      ]);
      return selectedGenres.every((g) => allItemGenres.has(g));
    };

    const matchesUnwatched = (item: MediaItemWithDetails): boolean => {
      if (!onlyUnwatched) return true;
      if (item.isGroup) {
        return item.parts.some((p) => p.isUnwatchedByAll);
      }
      return item.isUnwatchedByAll;
    };

    const isUnratedByMe = (item: MediaItemWithDetails): boolean => {
      if (!currentUser) return true;
      if (item.isGroup) {
        return item.parts.length === 0 || item.parts.some((p) => {
          const score = p.statuses[currentUser.id]?.score;
          return score === null || score === undefined;
        });
      }
      const score = item.statuses[currentUser.id]?.score;
      return score === null || score === undefined;
    };

    const result = items.filter(
      (i) =>
        matchesSearch(i) &&
        matchesGenres(i) &&
        matchesUnwatched(i) &&
        (sortMode !== 'unwatched_by_me' || isUnratedByMe(i)),
    );

    if (sortMode === 'avg_desc') {
      return [...result].sort((a, b) => (b.averageScore ?? -1) - (a.averageScore ?? -1));
    }
    if (sortMode === 'avg_asc') {
      return [...result].sort((a, b) => {
        if (a.averageScore === null && b.averageScore === null) return 0;
        if (a.averageScore === null) return 1;
        if (b.averageScore === null) return -1;
        return a.averageScore - b.averageScore;
      });
    }
    if (sortMode === 'title_asc') {
      return [...result].sort((a, b) => a.title.localeCompare(b.title, 'ru'));
    }
    if (sortMode === 'year_desc') {
      return [...result].sort(
        (a, b) => (getEffectiveReleaseYear(b) ?? 0) - (getEffectiveReleaseYear(a) ?? 0),
      );
    }
    return result;
  }, [items, searchQuery, selectedGenres, onlyUnwatched, sortMode, currentUser]);

  // Reset visible slice to initial 20 when filters, sort, or category change
  useEffect(() => {
    if (loadMoreTimerRef.current !== null) {
      window.clearTimeout(loadMoreTimerRef.current);
      loadMoreTimerRef.current = null;
    }
    setLoadingMore(false);
    setVisibleCount(INITIAL_VISIBLE_ITEMS);
  }, [activeCategory, searchQuery, selectedGenres, onlyUnwatched, sortMode]);

  useEffect(() => {
    return () => {
      if (loadMoreTimerRef.current !== null) {
        window.clearTimeout(loadMoreTimerRef.current);
      }
    };
  }, []);

  const visibleItems = useMemo(() => {
    return filteredItems.slice(0, visibleCount);
  }, [filteredItems, visibleCount]);

  const handleLoadMore = useCallback(() => {
    if (loadingMore || visibleCount >= filteredItems.length) return;
    setLoadingMore(true);
    loadMoreTimerRef.current = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(filteredItems.length, prev + LOAD_MORE_STEP));
      setLoadingMore(false);
      loadMoreTimerRef.current = null;
    }, 220);
  }, [loadingMore, visibleCount, filteredItems.length]);

  const handleScrollToCatalogTop = useCallback(() => {
    const anchor = document.getElementById('catalog-top');
    if (anchor) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Resolve pending highlight/scroll by automatically expanding visible slice if needed
  useEffect(() => {
    if (!pendingScrollId || viewMode !== 'table' || loadingCategory) return;
    const targetIdx = filteredItems.findIndex(
      (item) => item.id === pendingScrollId || item.parts.some((p) => p.id === pendingScrollId),
    );
    if (targetIdx === -1) return;

    const targetItem = filteredItems[targetIdx];
    if (targetItem.isGroup && targetItem.id !== pendingScrollId) {
      setExpandedSagas((prev) => ({ ...prev, [targetItem.id]: true }));
    }

    if (targetIdx + 1 > visibleCount) {
      setVisibleCount(Math.min(filteredItems.length, targetIdx + 10));
    }

    const targetId = pendingScrollId;
    setPendingScrollId(null);
    setHighlightedItemId(targetId);
    window.setTimeout(() => {
      const el = document.getElementById(`row-${targetId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 140);
    window.setTimeout(() => setHighlightedItemId(null), 3200);
  }, [pendingScrollId, filteredItems, visibleCount, viewMode, loadingCategory]);

  // Optimistic rating & comment update
  const handleRate = async (
    mediaItemId: string,
    targetUserId: string,
    score: number | null,
    comment?: string | null,
  ) => {
    const snapshotItems = items;
    const snapshotStats = stats;

    const patchItem = (item: MediaItemWithDetails): MediaItemWithDetails => {
      if (item.id === mediaItemId) {
        const prevStatus = item.statuses[targetUserId];
        const nextComment =
          comment === undefined ? (prevStatus?.comment ?? null) : comment?.trim() || null;
        return {
          ...item,
          statuses: {
            ...item.statuses,
            [targetUserId]: { score, watched: score !== null, comment: nextComment },
          },
        };
      }
      if (item.isGroup && item.parts.length > 0) {
        return {
          ...item,
          parts: item.parts.map(patchItem),
        };
      }
      return item;
    };

    const patched = items.map(patchItem);
    const recalculated = recalculateTree(patched, users, activeCategory);
    setItems(recalculated.items);
    setStats(recalculated.stats);

    try {
      await api.setScore(mediaItemId, score, targetUserId, comment);
    } catch (err) {
      setItems(snapshotItems);
      setStats(snapshotStats);
      setToastError(err instanceof Error ? err.message : 'Не удалось сохранить оценку');
    }
  };

  const handleDelete = async (mediaItemId: string) => {
    try {
      await api.deleteMedia(mediaItemId);
      await loadCategory(activeCategory);
    } catch (err) {
      setToastError(err instanceof Error ? err.message : 'Не удалось удалить тайтл');
    }
  };

  const handleToggleAllSagas = () => {
    const sagaIds = items.filter((i) => i.isGroup).map((i) => i.id);
    if (sagaIds.length === 0) return;
    const allExpanded = sagaIds.every((id) => expandedSagas[id]);
    const next: Record<string, boolean> = {};
    for (const id of sagaIds) {
      next[id] = !allExpanded;
    }
    setExpandedSagas(next);
  };

  const handleToggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre],
    );
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setCurrentUser(null);
      setUsers([]);
      setItems([]);
      setHubData(null);
    }
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--accent)]" />
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onAuthenticated={(user) => setCurrentUser(user)} />;
  }

  const isAdmin = currentUser.username.toLowerCase() === 'serega';
  const activeCategoryMeta = CATEGORY_LIST.find((c) => c.id === activeCategory)!;
  const activeThemeMeta = THEME_PRESETS.find((t) => t.id === settings.theme) ?? THEME_PRESETS[0];
  const sagaIds = items.filter((i) => i.isGroup).map((i) => i.id);
  const anySagaExpanded = sagaIds.some((id) => expandedSagas[id]);
  const isSidebarNav = settings.navStyle === 'sidebar';
  const isCompactDensity = settings.density === 'compact';

  const sectionSpace = isCompactDensity ? 'space-y-3 sm:space-y-3.5' : 'space-y-4 sm:space-y-5';
  const cardPad = isCompactDensity ? 'p-3 sm:p-4' : 'p-3.5 sm:p-5';

  const renderTopWidgets = () => {
    if (settings.headerStats === 'hidden') return null;

    if (settings.headerStats === 'compact') {
      return (
        <section className="glass-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[var(--text-muted)]">В разделе</span>
              <span className="font-mono-num text-sm font-extrabold text-[var(--text-primary)]">
                {stats?.topLevelCount ?? 0}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[var(--text-muted)]">Средний</span>
              <span className="font-mono-num text-sm font-extrabold text-[var(--text-primary)]">
                {stats?.clubAverage !== null && stats?.clubAverage !== undefined
                  ? stats.clubAverage.toFixed(1)
                  : '—'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                Шедевры 11
                <Flame className="h-3 w-3 text-amber-500" />
              </span>
              <span className="font-mono-num text-sm font-extrabold text-[var(--text-primary)]">
                {stats?.masterpieceCount ?? 0}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[var(--text-muted)]">Без оценок</span>
              <span className="font-mono-num text-sm font-extrabold text-[var(--text-primary)]">
                {stats?.unwatchedCount ?? 0}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentRoulettePick && (
              <button
                type="button"
                onClick={handleJumpToRoulettePick}
                title="Перейти к выбранному тайтлу"
                className="kh-panel inline-flex max-w-[260px] items-center gap-2 px-2.5 py-1.5 text-xs transition hover:border-[var(--accent-border)]"
              >
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {currentRoulettePick.title}
                </span>
                <Crosshair className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSpinRoulette}
              disabled={unwatchedPool.length <= 1 || spinning}
              className="kh-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
            >
              <Dices
                className={`h-3.5 w-3.5 ${spinning ? 'animate-spin text-[var(--accent-text)]' : ''}`}
              />
              Рулетка
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="grid gap-3 sm:gap-4 lg:grid-cols-12">
        {/* Left 2x2 Stats */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:col-span-7">
          <div className={`glass-surface ${cardPad}`}>
            <p className="font-mono-num text-[10px] font-medium tracking-wider text-[var(--text-muted)] sm:text-[11px]">
              В РАЗДЕЛЕ
            </p>
            <p className="mt-1 font-mono-num text-2xl font-extrabold text-[var(--text-primary)] sm:mt-1.5 sm:text-3xl">
              {stats?.topLevelCount ?? 0}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-muted)] sm:text-xs">
              <span className="font-mono-num">{stats?.sagaCount ?? 0}</span> саг ·{' '}
              <span className="font-mono-num">{stats?.totalEntitiesCount ?? 0}</span> ед.
            </p>
          </div>

          <div className={`glass-surface ${cardPad}`}>
            <p className="font-mono-num text-[10px] font-medium tracking-wider text-[var(--text-muted)] sm:text-[11px]">
              СРЕДНИЙ БАЛЛ
            </p>
            <p className="mt-1 font-mono-num text-2xl font-extrabold text-[var(--text-primary)] sm:mt-1.5 sm:text-3xl">
              {stats?.clubAverage !== null && stats?.clubAverage !== undefined
                ? stats.clubAverage.toFixed(1)
                : '—'}
            </p>
            <p className="mt-1 text-[11px] text-[var(--score-high-text)] sm:text-xs">
              по оценённым
            </p>
          </div>

          <div className={`glass-surface ${cardPad}`}>
            <p className="inline-flex items-center gap-1 font-mono-num text-[10px] font-medium tracking-wider text-[var(--text-muted)] sm:text-[11px]">
              ШЕДЕВРЫ 11
              <Flame className="h-3 w-3 text-amber-500 sm:h-3.5 sm:w-3.5" />
            </p>
            <p className="mt-1 font-mono-num text-2xl font-extrabold text-[var(--text-primary)] sm:mt-1.5 sm:text-3xl">
              {stats?.masterpieceCount ?? 0}
            </p>
            <p className="mt-1 text-[11px] text-[var(--masterpiece-text)] sm:text-xs">
              золотой фонд
            </p>
          </div>

          <div className={`glass-surface ${cardPad}`}>
            <p className="font-mono-num text-[10px] font-medium tracking-wider text-[var(--text-muted)] sm:text-[11px]">
              НЕ СМОТРЕЛ НИКТО
            </p>
            <p className="mt-1 font-mono-num text-2xl font-extrabold text-[var(--text-primary)] sm:mt-1.5 sm:text-3xl">
              {stats?.unwatchedCount ?? 0}
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-muted)] sm:text-xs">
              кандидаты на вечер
            </p>
          </div>
        </div>

        {/* Right Roulette Widget */}
        <div className={`glass-surface flex flex-col justify-between ${cardPad} lg:col-span-5`}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-[11px] font-medium tracking-wider text-[var(--text-muted)]">
              ЧТО ПОСМОТРЕТЬ СЕГОДНЯ
            </span>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {unwatchedPool.length} без оценок
            </span>
          </div>

          {currentRoulettePick ? (
            <div
              className={`kh-panel my-3.5 flex items-center gap-3.5 p-3 transition-opacity duration-150 ${
                spinning ? 'opacity-60' : 'opacity-100'
              }`}
            >
              <PosterArtwork
                title={currentRoulettePick.title}
                posterUrl={currentRoulettePick.posterUrl}
                theme={currentRoulettePick.posterTheme}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold text-[var(--text-primary)]">
                  {currentRoulettePick.title}
                  {currentRoulettePick.releaseYear ? ` (${currentRoulettePick.releaseYear})` : ''}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                  {currentRoulettePick.genreList.length > 0
                    ? currentRoulettePick.genreList.join(', ')
                    : 'Без жанров'}
                </p>
              </div>
            </div>
          ) : (
            <div className="kh-panel my-3.5 p-3.5 text-xs text-[var(--text-muted)]">
              В этой категории все тайтлы уже оценены. Добавьте новые на вечер!
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSpinRoulette}
              disabled={unwatchedPool.length <= 1 || spinning}
              className="kh-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
            >
              <Dices
                className={`h-3.5 w-3.5 ${spinning ? 'animate-spin text-[var(--accent-text)]' : ''}`}
              />
              Крутануть рулетку
            </button>
            <button
              type="button"
              onClick={handleJumpToRoulettePick}
              disabled={!currentRoulettePick}
              className="kh-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium disabled:opacity-40 whitespace-nowrap"
            >
              <Crosshair className="h-3.5 w-3.5" />
              Показать в каталоге
            </button>
          </div>
        </div>
      </section>
    );
  };

  const renderMainWorkspace = () => (
    <main
      className={
        isSidebarNav
          ? 'mx-auto w-full max-w-[1360px] flex-1 px-3 pb-14 pt-4 sm:px-6 sm:pb-16 sm:pt-6 lg:px-8'
          : 'mx-auto max-w-[1320px] px-3 pb-14 pt-5 sm:px-6 sm:pb-16 sm:pt-7'
      }
    >
      {toastError && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs text-[var(--danger-text)] sm:mb-5 sm:px-4">
          <span>{toastError}</span>
          <button
            type="button"
            onClick={() => setToastError(null)}
            className="shrink-0 font-semibold underline"
          >
            Скрыть
          </button>
        </div>
      )}

      {/* Workspace Header */}
      <section className="mb-4 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-[34px]">
            {viewMode === 'hub'
              ? 'Обзор Кинохаба'
              : isSidebarNav
                ? activeCategoryMeta.label
                : 'Кинохаб'}
          </h1>
          {isSidebarNav && viewMode === 'table' && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              <span className="font-mono-num">{stats?.topLevelCount ?? 0}</span> позиций · тема «
              {activeThemeMeta.name}»
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {!isSidebarNav && (
            <button
              type="button"
              onClick={() => setSettingsModalOpen(true)}
              className="kh-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap sm:px-3.5"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              Настройки
            </button>
          )}

          {isAdmin && !isSidebarNav && (
            <button
              type="button"
              onClick={() => setUsersModalOpen(true)}
              className="kh-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap sm:px-3.5"
            >
              <UserCog className="h-3.5 w-3.5" />
              Аккаунты
            </button>
          )}

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="kh-btn-primary inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold whitespace-nowrap sm:flex-none"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            {viewMode === 'table' ? activeCategoryMeta.addButtonLabel : 'Добавить контент'}
          </button>
        </div>
      </section>

      {viewMode === 'hub' ? (
        <HubOverview
          hub={hubData}
          currentUserId={currentUser.id}
          loading={loadingHub}
          onSelectCategory={handleSwitchCategory}
        />
      ) : (
        <div className={sectionSpace}>
          {renderTopWidgets()}

          {/* Category Tabs (horizontal scroll on phones, wrapped on desktop) + Quick Layout Switcher */}
          <section className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
            <div
              className={`no-scrollbar -mx-1 flex flex-nowrap items-center gap-2 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 ${
                isSidebarNav ? 'lg:hidden' : ''
              }`}
            >
              {VISIBLE_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSwitchCategory(cat.id)}
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 px-3 py-2 text-xs font-semibold transition whitespace-nowrap sm:px-3.5 ${
                      isActive ? 'kh-btn-accent' : 'kh-btn-secondary'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{cat.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono-num text-[11px] ${
                        isActive
                          ? 'bg-[var(--bg-surface-solid)] text-[var(--accent-text)]'
                          : 'bg-[var(--bg-hover)] text-[var(--text-muted)]'
                      }`}
                    >
                      {categoryCounts[cat.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Quick View Mode Switcher */}
            <div className="inline-flex w-full items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 sm:ml-auto sm:w-auto">
              {QUICK_LAYOUT_BUTTONS.map((btn) => {
                const Icon = btn.icon;
                const active = settings.layout === btn.id;
                return (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => updateSettings({ layout: btn.id })}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap sm:flex-none ${
                      active
                        ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--accent-border)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Filters & Search Bar */}
          <section className={`glass-surface space-y-3 ${isCompactDensity ? 'p-3 sm:p-3.5' : 'p-3.5 sm:p-4'}`}>
            <div className="grid gap-2.5 sm:gap-3 md:grid-cols-[1fr_220px_auto_auto]">
              <div>
                <label
                  htmlFor="table-search"
                  className="mb-1.5 block font-mono-num text-[11px] tracking-wider text-[var(--text-muted)]"
                >
                  ПОИСК ПО НАЗВАНИЮ ИЛИ ГОДУ
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-faint)]" />
                  <input
                    id="table-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Например: Интерстеллар, Гарри Поттер, 2014..."
                    className="kh-input w-full py-2 pl-9 pr-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="table-sort"
                  className="mb-1.5 block font-mono-num text-[11px] tracking-wider text-[var(--text-muted)]"
                >
                  СОРТИРОВКА
                </label>
                <select
                  id="table-sort"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="kh-input w-full px-3 py-2 text-sm"
                >
                  <option value="default">По умолчанию</option>
                  <option value="unwatched_by_me">Не смотрел я</option>
                  <option value="avg_desc">Сначала высокий балл</option>
                  <option value="avg_asc">Сначала низкий балл</option>
                  <option value="title_asc">По названию (А–Я)</option>
                  <option value="year_desc">По году (сначала новые)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2 md:contents">
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setOnlyUnwatched((prev) => !prev)}
                    className={`inline-flex h-[38px] w-full items-center justify-center gap-1.5 px-3 text-xs font-semibold transition whitespace-nowrap md:w-auto md:px-3.5 ${
                      onlyUnwatched ? 'kh-btn-accent' : 'kh-btn-secondary'
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Не смотрел никто</span>
                  </button>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleToggleAllSagas}
                    disabled={sagaIds.length === 0}
                    className="kh-btn-secondary inline-flex h-[38px] w-full items-center justify-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-40 whitespace-nowrap md:w-auto md:px-3.5"
                  >
                    <ChevronsUpDown className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {anySagaExpanded ? 'Свернуть саги' : 'Развернуть саги'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Dynamic Genre Filter Buttons */}
            {availableGenres.length > 0 && (
              <div className="no-scrollbar -mx-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pt-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                <button
                  type="button"
                  onClick={() => setSelectedGenres([])}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition whitespace-nowrap sm:py-1 ${
                    selectedGenres.length === 0 ? 'kh-btn-accent' : 'kh-btn-secondary'
                  }`}
                >
                  Все жанры
                </button>
                {availableGenres.map((genre) => {
                  const active = selectedGenres.includes(genre);
                  return (
                    <button
                      key={genre}
                      type="button"
                      onClick={() => handleToggleGenre(genre)}
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition whitespace-nowrap sm:py-1 ${
                        active ? 'kh-btn-accent' : 'kh-btn-secondary'
                      }`}
                    >
                      {genre}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Main Catalog Content (Table / Poster Gallery / Compact List) */}
          <div id="catalog-top" className="scroll-mt-20 space-y-3">
            {loadingCategory && items.length === 0 ? (
              <div className="glass-surface space-y-3 p-6">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="h-14 animate-pulse rounded-xl bg-[var(--bg-subtle)]"
                  />
                ))}
              </div>
            ) : settings.layout === 'grid' ? (
              <MediaPosterGrid
                items={visibleItems}
                users={users}
                currentUser={currentUser}
                editAllMode={false}
                density={settings.density}
                expandedSagas={expandedSagas}
                highlightedItemId={highlightedItemId}
                activeGenres={selectedGenres}
                onToggleSaga={(sagaId) =>
                  setExpandedSagas((prev) => ({ ...prev, [sagaId]: !prev[sagaId] }))
                }
                onToggleGenre={handleToggleGenre}
                onRate={(itemId, userId, score, comment) =>
                  void handleRate(itemId, userId, score, comment)
                }
                onDelete={(itemId) => void handleDelete(itemId)}
                onOpenAddModal={() => setAddModalOpen(true)}
                onPreviewEnter={hoverPreview.scheduleOpen}
                onPreviewMove={hoverPreview.updatePointerX}
                onPreviewLeave={hoverPreview.scheduleClose}
                onPreviewHide={hoverPreview.hideNow}
              />
            ) : (
              <MediaTable
                items={visibleItems}
                users={users}
                currentUser={currentUser}
                editAllMode={false}
                compactLayout={settings.layout === 'compact'}
                density={settings.density}
                expandedSagas={expandedSagas}
                highlightedItemId={highlightedItemId}
                sortMode={sortMode}
                activeGenres={selectedGenres}
                onToggleSaga={(sagaId) =>
                  setExpandedSagas((prev) => ({ ...prev, [sagaId]: !prev[sagaId] }))
                }
                onToggleGenre={handleToggleGenre}
                onSortChange={setSortMode}
                onRate={(itemId, userId, score, comment) =>
                  void handleRate(itemId, userId, score, comment)
                }
                onDelete={(itemId) => void handleDelete(itemId)}
                onOpenAddModal={() => setAddModalOpen(true)}
                onPreviewEnter={hoverPreview.scheduleOpen}
                onPreviewMove={hoverPreview.updatePointerX}
                onPreviewLeave={hoverPreview.scheduleClose}
                onPreviewHide={hoverPreview.hideNow}
              />
            )}

            <InfiniteScrollFooter
              visibleCount={visibleCount}
              totalItems={filteredItems.length}
              stepSize={LOAD_MORE_STEP}
              isLoadingMore={loadingMore}
              onLoadMore={handleLoadMore}
              onScrollTop={handleScrollToCatalogTop}
            />
          </div>
        </div>
      )}
    </main>
  );

  return (
    <div className="min-h-screen overflow-x-clip">
      {isSidebarNav ? (
        <div className="flex min-h-screen flex-col lg:flex-row">
          {/* Desktop Left Sidebar */}
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[248px] lg:shrink-0 lg:flex-col lg:justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-header)] px-4 py-5 backdrop-blur-md">
            <div className="space-y-6">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className="flex items-center gap-2.5 px-2 text-left"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Film className="h-4 w-4" />
                </div>
                <span className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                  Кинохаб
                </span>
              </button>

              <div className="space-y-1">
                <p className="px-2.5 pb-1 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[var(--text-faint)]">
                  Разделы
                </p>
                {VISIBLE_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id];
                  const active = viewMode === 'table' && activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSwitchCategory(cat.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] ring-1 ring-[var(--accent-border)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {cat.label}
                      </span>
                      <span className="font-mono-num text-[11px] opacity-80">
                        {categoryCounts[cat.id] ?? 0}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1 border-t border-[var(--border-divider)] pt-4">
                <button
                  type="button"
                  onClick={() => setViewMode('hub')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    viewMode === 'hub'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] ring-1 ring-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  Обзор хаба
                </button>

                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(true)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                  Стиль и интерфейс
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setUsersModalOpen(true)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                  >
                    <UserCog className="h-4 w-4" />
                    Аккаунты
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2 border-t border-[var(--border-divider)] pt-4">
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-[var(--bg-hover)]"
              >
                <UserSignatureIcon
                  iconType={currentUser.iconType}
                  accentColor={currentUser.accentColor}
                  avatarUrl={currentUser.avatarUrl}
                  displayName={currentUser.displayName}
                  size={20}
                />
                <span
                  className="truncate font-semibold text-[var(--text-primary)]"
                  style={currentUser.nameColor ? { color: currentUser.nameColor } : undefined}
                >
                  {currentUser.displayName}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="kh-btn-secondary flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
              >
                <UserCircle2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Профиль
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="kh-btn-secondary flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium"
              >
                <LogOut className="h-3.5 w-3.5" />
                Выйти
              </button>
            </div>
          </aside>

          {/* Mobile Header Fallback for Sidebar Mode */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md lg:hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className="text-base font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap sm:text-lg"
              >
                Кинохаб
              </button>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode(viewMode === 'hub' ? 'table' : 'hub')}
                  className="kh-btn-secondary min-h-[36px] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                >
                  {viewMode === 'hub' ? 'Каталог' : 'Обзор'}
                </button>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  aria-label="Профиль"
                  className="kh-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-2 py-1.5 text-xs font-semibold whitespace-nowrap sm:px-2.5"
                >
                  <UserSignatureIcon
                    iconType={currentUser.iconType}
                    accentColor={currentUser.accentColor}
                    avatarUrl={currentUser.avatarUrl}
                    displayName={currentUser.displayName}
                    size={16}
                  />
                  <span className="hidden sm:inline">Профиль</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsModalOpen(true)}
                  aria-label="Настройки"
                  className="kh-btn-secondary flex h-9 w-9 items-center justify-center"
                >
                  <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Выйти"
                  className="kh-btn-secondary flex h-9 w-9 items-center justify-center"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          {renderMainWorkspace()}
        </div>
      ) : (
        <>
          {/* Classic Top Bar */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-header)] backdrop-blur-md">
            <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-2 px-3 py-2.5 sm:gap-6 sm:px-6 sm:py-3">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className="text-base font-extrabold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 sm:text-lg"
              >
                Кинохаб
              </button>

              <nav className="flex items-center gap-3.5 text-xs font-semibold sm:gap-6">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 border-b-2 py-1 transition whitespace-nowrap shrink-0 ${
                    viewMode === 'table'
                      ? 'border-[var(--accent)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  Каталог
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('hub')}
                  className={`inline-flex items-center gap-1.5 border-b-2 py-1 transition whitespace-nowrap shrink-0 ${
                    viewMode === 'hub'
                      ? 'border-[var(--accent)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="sm:hidden">Обзор</span>
                  <span className="hidden sm:inline">Обзор хаба</span>
                </button>
              </nav>

              <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className="hidden items-center gap-2 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] transition hover:bg-[var(--bg-hover)] sm:flex whitespace-nowrap"
                >
                  <UserSignatureIcon
                    iconType={currentUser.iconType}
                    accentColor={currentUser.accentColor}
                    avatarUrl={currentUser.avatarUrl}
                    displayName={currentUser.displayName}
                    size={18}
                  />
                  <span
                    className="font-semibold text-[var(--text-primary)]"
                    style={currentUser.nameColor ? { color: currentUser.nameColor } : undefined}
                  >
                    {currentUser.displayName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  aria-label="Профиль"
                  className="kh-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-2 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 sm:px-3"
                >
                  <span className="sm:hidden">
                    <UserSignatureIcon
                      iconType={currentUser.iconType}
                      accentColor={currentUser.accentColor}
                      avatarUrl={currentUser.avatarUrl}
                      displayName={currentUser.displayName}
                      size={16}
                    />
                  </span>
                  <UserCircle2 className="hidden h-3.5 w-3.5 text-[var(--accent-text)] sm:block" />
                  <span className="hidden sm:inline">Профиль</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label="Выйти"
                  className="kh-btn-secondary inline-flex min-h-[36px] items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 sm:px-3"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Выйти</span>
                </button>
              </div>
            </div>
          </header>

          {renderMainWorkspace()}
        </>
      )}

      {viewMode === 'table' && previewItem && hoverPreview.anchor && (
        <MediaPreviewCard
          item={previewItem}
          anchor={hoverPreview.anchor}
          users={users}
          currentUserId={currentUser.id}
          isVisible={hoverPreview.isVisible}
          onMouseEnter={hoverPreview.keepOpen}
          onMouseLeave={hoverPreview.scheduleClose}
          onClose={hoverPreview.hideNow}
        />
      )}

      {profileModalOpen && (
        <ProfileModal
          user={currentUser}
          onClose={() => setProfileModalOpen(false)}
          onSaved={(updated) => {
            setCurrentUser(updated);
            setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
            setHubData((prev) =>
              prev
                ? {
                    ...prev,
                    users: prev.users.map((u) => (u.id === updated.id ? updated : u)),
                  }
                : prev,
            );
          }}
        />
      )}

      {settingsModalOpen && (
        <SettingsModal
          settings={settings}
          isAdmin={isAdmin}
          onChange={updateSettings}
          onReset={resetSettings}
          onClose={() => setSettingsModalOpen(false)}
        />
      )}

      {addModalOpen && (
        <AddMediaModal
          initialCategory={activeCategory}
          currentUser={currentUser}
          onClose={() => setAddModalOpen(false)}
          onCreated={(createdCategory) => {
            setAddModalOpen(false);
            setActiveCategory(createdCategory);
            setViewMode('table');
            void loadCategory(createdCategory);
          }}
        />
      )}

      {usersModalOpen && isAdmin && (
        <ManageUsersModal
          users={users}
          onClose={() => setUsersModalOpen(false)}
          onUpdated={() => {
            if (viewMode === 'table') {
              void loadCategory(activeCategory);
            } else {
              void loadHub();
            }
          }}
        />
      )}
    </div>
  );
}
