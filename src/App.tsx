import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronsUpDown,
  Crosshair,
  Dices,
  EyeOff,
  Film,
  Flame,
  Gamepad2,
  LayoutGrid,
  LogOut,
  Plus,
  Search,
  Sparkles,
  Table2,
  Tv,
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
import { LoginView } from './components/LoginView';
import { HubOverview } from './components/HubOverview';
import { MediaTable, type SortMode } from './components/MediaTable';
import { AddMediaModal } from './components/AddMediaModal';
import { ManageUsersModal } from './components/ManageUsersModal';
import { UserSignatureIcon } from './components/UserBadge';
import { PosterArtwork } from './components/PosterArtwork';

const CATEGORY_ICONS: Record<MediaCategory, typeof Film> = {
  MOVIE: Film,
  SERIES: Tv,
  ANIME: Sparkles,
  GAME: Gamepad2,
  BOOK: BookOpen,
};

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
  // Auth state
  const [booting, setBooting] = useState(true);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);

  // Navigation & view state
  const [viewMode, setViewMode] = useState<'table' | 'hub'>('table');
  const [activeCategory, setActiveCategory] = useState<MediaCategory>('MOVIE');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [usersModalOpen, setUsersModalOpen] = useState(false);

  // Data state
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [items, setItems] = useState<MediaItemWithDetails[]>([]);
  const [stats, setStats] = useState<CategoryStats | null>(null);
  const [categoryCounts, setCategoryCounts] = useState<Record<MediaCategory, number>>({
    MOVIE: 0,
    SERIES: 0,
    ANIME: 0,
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
  const [expandedSagas, setExpandedSagas] = useState<Record<string, boolean>>({});
  const [highlightedItemId, setHighlightedItemId] = useState<string | null>(null);

  // Roulette state
  const [rouletteIndex, setRouletteIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);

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

  // Clear filters when switching category
  const handleSwitchCategory = (cat: MediaCategory, highlightId?: string) => {
    setActiveCategory(cat);
    setViewMode('table');
    setSearchQuery('');
    setSelectedGenres([]);
    setOnlyUnwatched(false);
    setRouletteIndex(0);
    if (highlightId) {
      setHighlightedItemId(highlightId);
      window.setTimeout(() => {
        const el = document.getElementById(`row-${highlightId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 280);
      window.setTimeout(() => setHighlightedItemId(null), 3200);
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
    setHighlightedItemId(currentRoulettePick.id);
    window.setTimeout(() => {
      const el = document.getElementById(`row-${currentRoulettePick.id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    window.setTimeout(() => setHighlightedItemId(null), 3200);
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

    const result = items.filter(
      (i) => matchesSearch(i) && matchesGenres(i) && matchesUnwatched(i),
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
      return [...result].sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0));
    }
    return result;
  }, [items, searchQuery, selectedGenres, onlyUnwatched, sortMode]);

  // Optimistic rating update
  const handleRate = async (
    mediaItemId: string,
    targetUserId: string,
    score: number | null,
  ) => {
    const snapshotItems = items;
    const snapshotStats = stats;

    const patchItem = (item: MediaItemWithDetails): MediaItemWithDetails => {
      if (item.id === mediaItemId) {
        return {
          ...item,
          statuses: {
            ...item.statuses,
            [targetUserId]: { score, watched: score !== null },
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
      await api.setScore(mediaItemId, score, targetUserId);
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
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-300" />
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView onAuthenticated={(user) => setCurrentUser(user)} />;
  }

  const isAdmin = currentUser.username.toLowerCase() === 'serega';

  const activeCategoryMeta = CATEGORY_LIST.find((c) => c.id === activeCategory)!;
  const sagaIds = items.filter((i) => i.isGroup).map((i) => i.id);
  const anySagaExpanded = sagaIds.some((id) => expandedSagas[id]);

  return (
    <div className="min-h-screen pb-16">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#0b0e14]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
          {/* Zone 1: Brand */}
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Кинохаб
          </button>

          {/* Zone 2: Clean Nav Links */}
          <nav className="flex items-center gap-6 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 border-b-2 py-1 transition whitespace-nowrap shrink-0 ${
                viewMode === 'table'
                  ? 'border-cyan-300 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              Таблица
            </button>
            <button
              type="button"
              onClick={() => setViewMode('hub')}
              className={`inline-flex items-center gap-1.5 border-b-2 py-1 transition whitespace-nowrap shrink-0 ${
                viewMode === 'hub'
                  ? 'border-cyan-300 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Обзор хаба
            </button>
          </nav>

          {/* Zone 3: Current User & Sign Out */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden items-center gap-2 text-xs text-slate-300 sm:flex whitespace-nowrap">
              <UserSignatureIcon
                iconType={currentUser.iconType}
                accentColor={currentUser.accentColor}
                size={15}
              />
              <span className="font-semibold text-white">{currentUser.displayName}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Выйти
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 pt-7 sm:px-6">
        {toastError && (
          <div className="mb-5 flex items-center justify-between rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            <span>{toastError}</span>
            <button
              type="button"
              onClick={() => setToastError(null)}
              className="font-semibold text-rose-100 underline"
            >
              Скрыть
            </button>
          </div>
        )}

        {/* Hero / Workspace Header */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-[34px]">
            Кинохаб
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setUsersModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200 whitespace-nowrap"
              >
                <UserCog className="h-3.5 w-3.5" />
                Аккаунты
              </button>
            )}

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-300 px-4 py-2 text-xs font-bold text-[#07131a] transition hover:bg-cyan-200 whitespace-nowrap"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              {viewMode === 'table' ? activeCategoryMeta.addButtonLabel : 'Добавить контент'}
            </button>
          </div>
        </section>

        {viewMode === 'hub' ? (
          <HubOverview
            hub={hubData}
            loading={loadingHub}
            onSelectCategory={handleSwitchCategory}
          />
        ) : (
          <div className="space-y-5">
            {/* Bento KPI Strip + Roulette Widget (Matches Screenshot 1) */}
            <section className="grid gap-4 lg:grid-cols-12">
              {/* Left 2x2 Stats */}
              <div className="grid grid-cols-2 gap-4 lg:col-span-7">
                <div className="glass-surface rounded-2xl p-4 sm:p-5">
                  <p className="font-mono-num text-[11px] font-medium tracking-wider text-slate-400">
                    В РАЗДЕЛЕ
                  </p>
                  <p className="mt-1.5 font-mono-num text-3xl font-extrabold text-white">
                    {stats?.topLevelCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    <span className="font-mono-num">{stats?.sagaCount ?? 0}</span> саг ·{' '}
                    <span className="font-mono-num">{stats?.totalEntitiesCount ?? 0}</span> ед. контента
                  </p>
                </div>

                <div className="glass-surface rounded-2xl p-4 sm:p-5">
                  <p className="font-mono-num text-[11px] font-medium tracking-wider text-slate-400">
                    СРЕДНИЙ БАЛЛ КЛУБА
                  </p>
                  <p className="mt-1.5 font-mono-num text-3xl font-extrabold text-white">
                    {stats?.clubAverage !== null && stats?.clubAverage !== undefined
                      ? stats.clubAverage.toFixed(1)
                      : '—'}
                  </p>
                  <p className="mt-1 text-xs text-emerald-400">по оценённым тайтлам</p>
                </div>

                <div className="glass-surface rounded-2xl p-4 sm:p-5">
                  <p className="inline-flex items-center gap-1 font-mono-num text-[11px] font-medium tracking-wider text-slate-400">
                    ШЕДЕВРЫ 11
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                  </p>
                  <p className="mt-1.5 font-mono-num text-3xl font-extrabold text-white">
                    {stats?.masterpieceCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-amber-400/90">золотой фонд компании</p>
                </div>

                <div className="glass-surface rounded-2xl p-4 sm:p-5">
                  <p className="font-mono-num text-[11px] font-medium tracking-wider text-slate-400">
                    НЕ СМОТРЕЛ НИКТО
                  </p>
                  <p className="mt-1.5 font-mono-num text-3xl font-extrabold text-white">
                    {stats?.unwatchedCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">кандидаты на вечер</p>
                </div>
              </div>

              {/* Right Roulette Widget */}
              <div className="glass-surface flex flex-col justify-between rounded-2xl p-5 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-medium tracking-wider text-slate-400">
                    ЧТО ПОСМОТРЕТЬ СЕГОДНЯ
                  </span>
                  <span className="font-mono-num text-xs text-slate-400">
                    {unwatchedPool.length} без оценок
                  </span>
                </div>

                {currentRoulettePick ? (
                  <div
                    className={`my-3.5 flex items-center gap-3.5 rounded-xl border border-white/10 bg-[#0b1018]/80 p-3 transition-opacity duration-150 ${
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
                      <p className="truncate text-[15px] font-bold text-white">
                        {currentRoulettePick.title}
                        {currentRoulettePick.releaseYear
                          ? ` (${currentRoulettePick.releaseYear})`
                          : ''}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {currentRoulettePick.genreList.length > 0
                          ? currentRoulettePick.genreList.join(', ')
                          : 'Без жанров'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="my-3.5 rounded-xl border border-white/10 bg-[#0b1018]/70 p-3.5 text-xs text-slate-400">
                    В этой категории все тайтлы уже оценены. Добавьте новые на вечер!
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSpinRoulette}
                    disabled={unwatchedPool.length <= 1 || spinning}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-cyan-400/50 hover:bg-cyan-400/10 disabled:opacity-45 whitespace-nowrap"
                  >
                    <Dices className={`h-3.5 w-3.5 ${spinning ? 'animate-spin text-cyan-300' : ''}`} />
                    Крутануть рулетку
                  </button>
                  <button
                    type="button"
                    onClick={handleJumpToRoulettePick}
                    disabled={!currentRoulettePick}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white disabled:opacity-40 whitespace-nowrap"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    Показать в таблице
                  </button>
                </div>
              </div>
            </section>

            {/* Category Tabs */}
            <section className="flex flex-wrap items-center gap-2">
              {VISIBLE_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSwitchCategory(cat.id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                      isActive
                        ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.025] text-slate-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{cat.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono-num text-[11px] ${
                        isActive
                          ? 'bg-cyan-300/20 text-cyan-100'
                          : 'bg-white/[0.06] text-slate-400'
                      }`}
                    >
                      {categoryCounts[cat.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </section>

            {/* Filters & Search Bar */}
            <section className="glass-surface rounded-2xl p-4 space-y-3.5">
              <div className="grid gap-3 md:grid-cols-[1fr_220px_auto_auto]">
                <div>
                  <label
                    htmlFor="table-search"
                    className="mb-1.5 block font-mono-num text-[11px] tracking-wider text-slate-400"
                  >
                    ПОИСК ПО НАЗВАНИЮ ИЛИ ГОДУ
                  </label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      id="table-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Например: Интерстеллар, Гарри Поттер, 2014..."
                      className="w-full rounded-xl border border-white/10 bg-[#0d1118] py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="table-sort"
                    className="mb-1.5 block font-mono-num text-[11px] tracking-wider text-slate-400"
                  >
                    СОРТИРОВКА ТАБЛИЦЫ
                  </label>
                  <select
                    id="table-sort"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3 py-2 text-sm text-white outline-none focus:border-cyan-400/60"
                  >
                    <option value="default">По умолчанию</option>
                    <option value="avg_desc">Сначала высокий балл</option>
                    <option value="avg_asc">Сначала низкий балл</option>
                    <option value="title_asc">По названию (А–Я)</option>
                    <option value="year_desc">По году (сначала новые)</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setOnlyUnwatched((prev) => !prev)}
                    className={`inline-flex h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition whitespace-nowrap ${
                      onlyUnwatched
                        ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    Не смотрел никто
                  </button>
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleToggleAllSagas}
                    disabled={sagaIds.length === 0}
                    className="inline-flex h-[38px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 text-xs font-semibold text-slate-300 transition hover:border-white/25 hover:text-white disabled:opacity-40 whitespace-nowrap"
                  >
                    <ChevronsUpDown className="h-3.5 w-3.5" />
                    {anySagaExpanded ? 'Свернуть саги' : 'Развернуть саги'}
                  </button>
                </div>
              </div>

              {/* Dynamic Genre Chips */}
              {availableGenres.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGenres([])}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition whitespace-nowrap ${
                      selectedGenres.length === 0
                        ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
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
                        className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition whitespace-nowrap ${
                          active
                            ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                            : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                        }`}
                      >
                        {genre}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Main Media Table */}
            {loadingCategory && items.length === 0 ? (
              <div className="glass-surface space-y-3 rounded-2xl p-6">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="h-14 animate-pulse rounded-xl bg-white/[0.03]"
                  />
                ))}
              </div>
            ) : (
              <MediaTable
                items={filteredItems}
                users={users}
                currentUser={currentUser}
                editAllMode={false}
                expandedSagas={expandedSagas}
                highlightedItemId={highlightedItemId}
                sortMode={sortMode}
                activeGenres={selectedGenres}
                onToggleSaga={(sagaId) =>
                  setExpandedSagas((prev) => ({ ...prev, [sagaId]: !prev[sagaId] }))
                }
                onToggleGenre={handleToggleGenre}
                onSortChange={setSortMode}
                onRate={(itemId, userId, score) => void handleRate(itemId, userId, score)}
                onDelete={(itemId) => void handleDelete(itemId)}
                onOpenAddModal={() => setAddModalOpen(true)}
              />
            )}
          </div>
        )}
      </main>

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
