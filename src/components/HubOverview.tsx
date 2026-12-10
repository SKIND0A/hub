import {
  ArrowUpRight,
  BookOpen,
  Clapperboard,
  Crown,
  Film,
  Flame,
  Gamepad2,
  Sparkles,
  Tv,
} from 'lucide-react';
import type {
  HubCategoryCard,
  HubOverviewResponse,
  MediaCategory,
} from '../types/media';
import { CATEGORY_LIST } from '../types/media';
import { PosterArtwork } from './PosterArtwork';
import { AchievementsSection } from './AchievementsSection';

interface HubOverviewProps {
  hub: HubOverviewResponse | null;
  currentUserId: string;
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

const CATEGORY_SUBTITLES: Record<MediaCategory, string> = {
  MOVIE: 'Топ фильмов по оценкам клуба',
  SERIES: 'Топ сериалов по оценкам клуба',
  ANIME: 'Топ аниме по оценкам клуба',
  CARTOON: 'Топ мультов по оценкам клуба',
  GAME: 'Топ игр по оценкам клуба',
  BOOK: 'Топ книг по оценкам клуба',
};

const FEATURED_CATEGORIES: MediaCategory[] = ['MOVIE', 'SERIES', 'ANIME'];

function formatRatingCount(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} оц.`;
  return `${count} оц.`;
}

function CategoryTopShowcase({
  card,
  onSelectCategory,
}: {
  card: HubCategoryCard;
  onSelectCategory: (category: MediaCategory, highlightItemId?: string) => void;
}) {
  const meta = CATEGORY_LIST.find((c) => c.id === card.category)!;
  const Icon = CATEGORY_ICONS[card.category];

  return (
    <section className="glass-surface p-4 transition hover:border-[var(--accent-border)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[var(--accent-text)]">
            <Icon className="h-4 w-4" />
            <span className="text-xs font-semibold">
              {CATEGORY_SUBTITLES[card.category]}
            </span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-2xl">
            {meta.label}
          </h2>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            <span className="font-mono-num text-[var(--text-primary)]">
              {card.count}
            </span>{' '}
            позиций
            {card.sagaCount > 0 && (
              <>
                {' · '}
                <span className="font-mono-num text-[var(--text-primary)]">
                  {card.sagaCount}
                </span>{' '}
                саг
              </>
            )}
            {' · '}
            <span className="font-mono-num text-[var(--text-primary)]">
              {card.unwatchedCount}
            </span>{' '}
            без оценок
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSelectCategory(card.category)}
          className="kh-btn-accent flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          Открыть каталог
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {card.recentRated.length > 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-5">
          {card.recentRated.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCategory(card.category, item.id)}
              className="group flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 text-left transition hover:border-[var(--accent-border)] hover:bg-[var(--bg-hover)] sm:p-3"
            >
              <div>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="relative">
                    <PosterArtwork
                      title={item.title}
                      posterUrl={item.posterUrl}
                      theme={item.posterTheme}
                      size="sm"
                      enableHoverPreview
                    />
                    <span
                      className={`absolute -left-1.5 -top-1.5 inline-flex h-5 min-w-[22px] items-center justify-center rounded-md border px-1 font-mono-num text-[10px] font-extrabold shadow-sm ${
                        idx === 0
                          ? 'border-amber-400/70 bg-amber-500 text-zinc-950'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface-solid)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {idx === 0 ? <Crown className="h-3 w-3" /> : `#${idx + 1}`}
                    </span>
                  </div>

                  {item.averageScore !== null && (
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 font-mono-num text-xs font-extrabold ${
                        item.hasEleven ? 'masterpiece-glow' : 'kh-score-high'
                      }`}
                    >
                      {item.averageScore.toFixed(1)}
                      {item.hasEleven && <Flame className="h-3 w-3" />}
                    </span>
                  )}
                </div>

                <h3 className="line-clamp-2 text-sm font-bold leading-snug text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent-text)]">
                  {item.title}
                </h3>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-2 font-mono-num text-[11px] text-[var(--text-faint)]">
                <span>{item.releaseYear ?? '—'}</span>
                {typeof item.ratedCount === 'number' && item.ratedCount > 0 && (
                  <span className="text-[var(--text-muted)]">
                    {formatRatingCount(item.ratedCount)}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-muted)]">
          Пока нет оценённых тайтлов — добавьте первые оценки в каталоге.
        </div>
      )}
    </section>
  );
}

export function HubOverview({
  hub,
  currentUserId,
  loading,
  onSelectCategory,
}: HubOverviewProps) {
  if (loading || !hub) {
    return (
      <div className="space-y-4">
        <div className="glass-surface h-64 animate-pulse" />
        <div className="glass-surface h-64 animate-pulse" />
        <div className="glass-surface h-64 animate-pulse" />
      </div>
    );
  }

  const featuredCards = FEATURED_CATEGORIES.map((cat) =>
    hub.categories.find((c) => c.category === cat),
  ).filter((c): c is HubCategoryCard => Boolean(c));

  const cartoonCard = hub.categories.find((c) => c.category === 'CARTOON');

  return (
    <div className="space-y-5">
      {/* Large Top-Rated Showcase Plaques: Movies, Series, Anime */}
      {featuredCards.map((card) => (
        <CategoryTopShowcase
          key={card.category}
          card={card}
          onSelectCategory={onSelectCategory}
        />
      ))}

      {/* Cartoons: full showcase if rated items exist, otherwise sleek compact banner */}
      {cartoonCard &&
        (cartoonCard.recentRated.length > 0 ? (
          <CategoryTopShowcase
            card={cartoonCard}
            onSelectCategory={onSelectCategory}
          />
        ) : (
          <section className="glass-surface flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:border-[var(--accent-border)] sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--accent-text)]">
                <Clapperboard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                  Мульты
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  <span className="font-mono-num text-[var(--text-primary)]">
                    {cartoonCard.count}
                  </span>{' '}
                  позиций · оцените первые мульты, чтобы здесь появился топ клуба
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('CARTOON')}
              className="kh-btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Открыть каталог
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </section>
        ))}

      {/* Club Achievements & Milestones */}
      <AchievementsSection
        users={hub.users}
        currentUserId={currentUserId}
        userStats={hub.userStats ?? []}
      />
    </div>
  );
}
