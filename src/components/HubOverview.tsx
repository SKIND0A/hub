import { useEffect, useState } from 'react';
import {
  Film,
  Tv,
  Sparkles,
  Gamepad2,
  BookOpen,
  Dices,
  ArrowUpRight,
  Flame,
} from 'lucide-react';
import type {
  HubOverviewResponse,
  MediaCategory,
  MediaItemWithDetails,
} from '../types/media';
import { CATEGORY_LIST, HIDDEN_CATEGORIES } from '../types/media';
import { PosterArtwork } from './PosterArtwork';

interface HubOverviewProps {
  hub: HubOverviewResponse | null;
  loading: boolean;
  onSelectCategory: (category: MediaCategory, highlightItemId?: string) => void;
}

const CATEGORY_ICONS: Record<MediaCategory, typeof Film> = {
  MOVIE: Film,
  SERIES: Tv,
  ANIME: Sparkles,
  GAME: Gamepad2,
  BOOK: BookOpen,
};

export function HubOverview({
  hub,
  loading,
  onSelectCategory,
}: HubOverviewProps) {
  const [rouletteIndex, setRouletteIndex] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const pool = (hub?.unwatchedPool ?? []).filter(
    (item) => !HIDDEN_CATEGORIES.has(item.category),
  );
  const currentPick: MediaItemWithDetails | null =
    pool.length > 0 ? pool[rouletteIndex % pool.length] : null;

  useEffect(() => {
    if (pool.length > 0 && rouletteIndex >= pool.length) {
      setRouletteIndex(0);
    }
  }, [pool.length, rouletteIndex]);

  const handleSpin = () => {
    if (pool.length <= 1 || spinning) return;
    setSpinning(true);
    let ticks = 0;
    const totalTicks = 9;
    const interval = window.setInterval(() => {
      ticks++;
      setRouletteIndex((prev) => (prev + 1) % pool.length);
      if (ticks >= totalTicks) {
        window.clearInterval(interval);
        const randomNext = Math.floor(Math.random() * pool.length);
        setRouletteIndex(randomNext);
        setSpinning(false);
      }
    }, 65);
  };

  if (loading || !hub) {
    return (
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="glass-surface h-64 animate-pulse rounded-2xl lg:col-span-7" />
        <div className="glass-surface h-64 animate-pulse rounded-2xl lg:col-span-5" />
        <div className="glass-surface h-40 animate-pulse rounded-2xl lg:col-span-6" />
        <div className="glass-surface h-40 animate-pulse rounded-2xl lg:col-span-6" />
      </div>
    );
  }

  const movieCard = hub.categories.find((c) => c.category === 'MOVIE');
  const secondaryCategories = hub.categories.filter(
    (c) => c.category !== 'MOVIE' && !HIDDEN_CATEGORIES.has(c.category),
  );

  return (
    <div className="space-y-5">
      {/* Row 1: Primary Movies Bento Card + What to Watch Tonight Roulette */}
      <div className="grid gap-4 lg:grid-cols-12">
        {movieCard && (
          <div className="glass-surface group flex flex-col justify-between rounded-2xl p-6 transition hover:border-cyan-400/35 lg:col-span-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-1 flex items-center gap-2 text-cyan-300">
                  <Film className="h-5 w-5" />
                  <span className="text-xs font-semibold text-cyan-300/90">
                    Главный каталог клуба
                  </span>
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-white">
                  Фильмы
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  <span className="font-mono-num text-slate-200">{movieCard.count}</span> позиций ·{' '}
                  <span className="font-mono-num text-slate-200">{movieCard.sagaCount}</span> саг ·{' '}
                  <span className="font-mono-num text-slate-200">{movieCard.unwatchedCount}</span> без оценок
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('MOVIE')}
                className="flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-400/20 whitespace-nowrap shrink-0"
              >
                Открыть таблицу
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Recent / Top Rated Mini Previews */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {movieCard.recentRated.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectCategory('MOVIE', item.id)}
                  className="flex flex-col items-start rounded-xl border border-white/8 bg-white/[0.02] p-2.5 text-left transition hover:border-white/20 hover:bg-white/[0.04]"
                >
                  <div className="mb-2 flex w-full items-start justify-between gap-2">
                    <PosterArtwork
                      title={item.title}
                      posterUrl={item.posterUrl}
                      theme={item.posterTheme}
                      size="xs"
                    />
                    {item.averageScore !== null && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${
                          item.hasEleven
                            ? 'masterpiece-glow text-amber-300'
                            : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        }`}
                      >
                        {item.averageScore.toFixed(1)}
                        {item.hasEleven && <Flame className="h-3 w-3 text-amber-400" />}
                      </span>
                    )}
                  </div>
                  <span className="line-clamp-1 w-full text-xs font-semibold text-slate-100">
                    {item.title}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-500">
                    {item.releaseYear ?? '—'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* What to Watch Tonight Roulette Widget */}
        <div className="glass-surface flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-200">
              Что посмотреть сегодня
            </h2>
            <span className="font-mono-num text-xs text-slate-400">
              {pool.length} без оценок
            </span>
          </div>

          {currentPick ? (
            <div
              className={`my-4 flex items-center gap-4 rounded-xl border border-white/10 bg-[#0b1018]/80 p-3.5 transition-opacity duration-150 ${
                spinning ? 'opacity-65' : 'opacity-100'
              }`}
            >
              <PosterArtwork
                title={currentPick.title}
                posterUrl={currentPick.posterUrl}
                theme={currentPick.posterTheme}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-bold text-white">
                  {currentPick.title}
                  {currentPick.releaseYear ? ` (${currentPick.releaseYear})` : ''}
                </p>
                <p className="mt-1 truncate text-xs text-slate-400">
                  {currentPick.genreList.length > 0
                    ? currentPick.genreList.join(', ')
                    : 'Жанры не указаны'}
                </p>
              </div>
            </div>
          ) : (
            <div className="my-4 rounded-xl border border-white/10 bg-[#0b1018]/60 p-4 text-xs text-slate-400">
              Все тайтлы уже получили хотя бы одну оценку. Добавьте новый фильм в список!
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSpin}
              disabled={pool.length <= 1 || spinning}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-cyan-400/50 hover:bg-cyan-400/10 disabled:opacity-45 whitespace-nowrap"
            >
              <Dices className={`h-4 w-4 ${spinning ? 'animate-spin text-cyan-300' : ''}`} />
              Крутануть рулетку
            </button>
            {currentPick && (
              <button
                type="button"
                onClick={() => onSelectCategory(currentPick.category, currentPick.id)}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white whitespace-nowrap"
              >
                Показать в таблице
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Secondary Categories Bento Grid */}
      <div className="grid gap-4 sm:grid-cols-2">
        {secondaryCategories.map((cat) => {
          const meta = CATEGORY_LIST.find((c) => c.id === cat.category)!;
          const Icon = CATEGORY_ICONS[cat.category];
          const topItem = cat.recentRated[0];

          return (
            <button
              key={cat.category}
              type="button"
              onClick={() => onSelectCategory(cat.category)}
              className="glass-surface group flex flex-col justify-between rounded-2xl p-5 text-left transition hover:border-cyan-400/40 hover:bg-white/[0.04]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition group-hover:border-cyan-400/40 group-hover:text-cyan-300">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-mono-num text-2xl font-bold text-white">
                  {cat.count}
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-base font-bold text-white group-hover:text-cyan-200 transition-colors">
                  {meta.label}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {topItem
                    ? `Лидер: ${topItem.title} (${topItem.averageScore?.toFixed(1) ?? '—'})`
                    : `${cat.unwatchedCount} без оценок`}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
