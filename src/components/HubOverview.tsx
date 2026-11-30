import { useEffect, useState } from 'react';
import {
  Film,
  Tv,
  Sparkles,
  Clapperboard,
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
  CARTOON: Clapperboard,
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
        <div className="glass-surface h-64 animate-pulse lg:col-span-7" />
        <div className="glass-surface h-64 animate-pulse lg:col-span-5" />
        <div className="glass-surface h-40 animate-pulse lg:col-span-6" />
        <div className="glass-surface h-40 animate-pulse lg:col-span-6" />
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
          <div className="glass-surface group flex flex-col justify-between p-6 transition hover:border-[var(--accent-border)] lg:col-span-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-1 flex items-center gap-2 text-[var(--accent-text)]">
                  <Film className="h-5 w-5" />
                  <span className="text-xs font-semibold">
                    Главный каталог клуба
                  </span>
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
                  Фильмы
                </h2>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  <span className="font-mono-num text-[var(--text-primary)]">
                    {movieCard.count}
                  </span>{' '}
                  позиций ·{' '}
                  <span className="font-mono-num text-[var(--text-primary)]">
                    {movieCard.sagaCount}
                  </span>{' '}
                  саг ·{' '}
                  <span className="font-mono-num text-[var(--text-primary)]">
                    {movieCard.unwatchedCount}
                  </span>{' '}
                  без оценок
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('MOVIE')}
                className="kh-btn-accent flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Открыть каталог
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
                  className="flex flex-col items-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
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
                          item.hasEleven ? 'masterpiece-glow' : 'kh-score-high'
                        }`}
                      >
                        {item.averageScore.toFixed(1)}
                        {item.hasEleven && <Flame className="h-3 w-3" />}
                      </span>
                    )}
                  </div>
                  <span className="line-clamp-1 w-full text-xs font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--text-faint)]">
                    {item.releaseYear ?? '—'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* What to Watch Tonight Roulette Widget */}
        <div className="glass-surface flex flex-col justify-between p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Что посмотреть сегодня
            </h2>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {pool.length} без оценок
            </span>
          </div>

          {currentPick ? (
            <div
              className={`kh-panel my-4 flex items-center gap-4 p-3.5 transition-opacity duration-150 ${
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
                <p className="truncate text-base font-bold text-[var(--text-primary)]">
                  {currentPick.title}
                  {currentPick.releaseYear ? ` (${currentPick.releaseYear})` : ''}
                </p>
                <p className="mt-1 truncate text-xs text-[var(--text-muted)]">
                  {currentPick.genreList.length > 0
                    ? currentPick.genreList.join(', ')
                    : 'Жанры не указаны'}
                </p>
              </div>
            </div>
          ) : (
            <div className="kh-panel my-4 p-4 text-xs text-[var(--text-muted)]">
              Все тайтлы уже получили хотя бы одну оценку. Добавьте новый фильм в список!
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSpin}
              disabled={pool.length <= 1 || spinning}
              className="kh-btn-secondary flex items-center gap-2 px-3.5 py-2 text-xs font-semibold disabled:opacity-45 whitespace-nowrap"
            >
              <Dices
                className={`h-4 w-4 ${spinning ? 'animate-spin text-[var(--accent-text)]' : ''}`}
              />
              Крутануть рулетку
            </button>
            {currentPick && (
              <button
                type="button"
                onClick={() => onSelectCategory(currentPick.category, currentPick.id)}
                className="kh-btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium whitespace-nowrap"
              >
                Показать в каталоге
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Secondary Categories Bento Grid */}
      <div className="grid gap-4 sm:grid-cols-3">
        {secondaryCategories.map((cat) => {
          const meta = CATEGORY_LIST.find((c) => c.id === cat.category)!;
          const Icon = CATEGORY_ICONS[cat.category];
          const topItem = cat.recentRated[0];

          return (
            <button
              key={cat.category}
              type="button"
              onClick={() => onSelectCategory(cat.category)}
              className="glass-surface group flex flex-col justify-between p-5 text-left transition hover:border-[var(--accent-border)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] transition group-hover:border-[var(--accent-border)] group-hover:text-[var(--accent-text)]">
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {cat.count}
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-base font-bold text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-text)]">
                  {meta.label}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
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
