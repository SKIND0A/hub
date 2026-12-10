import { Fragment, useEffect, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Layers,
  MessageSquareText,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import type { MediaItemWithDetails, PublicUser } from '../types/media';
import type { DensityMode } from '../types/appearance';
import type { PreviewAnchor } from '../hooks/useDesktopHoverPreview';
import { PosterArtwork } from './PosterArtwork';
import { UserSignatureIcon } from './UserBadge';
import { ScorePopover, type AnchorRect } from './ScorePopover';
import { CommentTooltip, type CommentTooltipEntry } from './CommentTooltip';
import {
  buildKinokinoWatchUrl,
  formatSagaYear,
  isSafeLink,
  pluralizeParts,
} from '../utils/mediaHelpers';
import { formatSagaHeading } from '../utils/saga';

interface MediaPosterGridProps {
  items: MediaItemWithDetails[];
  users: PublicUser[];
  currentUser: PublicUser;
  editAllMode: boolean;
  density: DensityMode;
  expandedSagas: Record<string, boolean>;
  highlightedItemId: string | null;
  activeGenres: string[];
  onToggleSaga: (sagaId: string) => void;
  onToggleGenre: (genre: string) => void;
  onRate: (
    mediaItemId: string,
    targetUserId: string,
    score: number | null,
    comment?: string | null,
  ) => void;
  onDelete: (mediaItemId: string) => void;
  onOpenAddModal: () => void;
  onPreviewEnter?: (itemId: string, anchor: PreviewAnchor) => void;
  onPreviewMove?: (clientX: number) => void;
  onPreviewLeave?: () => void;
  onPreviewHide?: () => void;
}

export function MediaPosterGrid({
  items,
  users,
  currentUser,
  editAllMode,
  density,
  expandedSagas,
  highlightedItemId,
  activeGenres,
  onToggleSaga,
  onToggleGenre,
  onRate,
  onDelete,
  onOpenAddModal,
  onPreviewEnter,
  onPreviewLeave,
  onPreviewHide,
}: MediaPosterGridProps) {
  const [openCell, setOpenCell] = useState<{
    itemId: string;
    userId: string;
    anchorRect: AnchorRect;
  } | null>(null);
  const [hoveredComment, setHoveredComment] = useState<{
    user: PublicUser;
    anchorRect: AnchorRect;
    entries: CommentTooltipEntry[];
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!hoveredComment) return;
    const hide = () => setHoveredComment(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [hoveredComment]);

  if (items.length === 0) {
    return (
      <div className="glass-surface flex flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-base font-semibold text-[var(--text-primary)]">
          Список пока пуст
        </p>
        <p className="mt-1.5 max-w-md text-xs text-[var(--text-muted)]">
          Добавьте первый тайтл вручную или через поиск Кинопоиска.
        </p>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="kh-btn-primary mt-5 px-4 py-2 text-xs font-bold"
        >
          + Добавить контент
        </button>
      </div>
    );
  }

  const gridGap = density === 'compact' ? 'gap-2.5 sm:gap-3' : 'gap-2.5 sm:gap-4';
  const gridCols =
    density === 'compact'
      ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

  const openScorePopover = (
    e: React.MouseEvent<HTMLButtonElement>,
    itemId: string,
    userId: string,
  ) => {
    onPreviewHide?.();
    const isSame = openCell?.itemId === itemId && openCell?.userId === userId;
    if (isSame) {
      setOpenCell(null);
      return;
    }
    // Anchor right beside the entire poster card on desktop (fallback to button rect)
    const cardEl = e.currentTarget.closest('article');
    const rect = (cardEl ?? e.currentTarget).getBoundingClientRect();
    setOpenCell({
      itemId,
      userId,
      anchorRect: {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      },
    });
  };

  const renderPosterCard = (
    cardItem: MediaItemWithDetails,
    options?: {
      parentSagaTitle?: string;
      parentSagaId?: string;
      partIndex?: number;
      isSagaExpanded?: boolean;
    },
  ) => {
    const isPart = Boolean(options?.parentSagaTitle);
    const isExpanded = Boolean(options?.isSagaExpanded);
    const isHighlighted = highlightedItemId === cardItem.id;
    const isConfirmingDelete = confirmDeleteId === cardItem.id;
    const firstPart = cardItem.isGroup ? cardItem.parts[0] : undefined;
    const displayYear = cardItem.isGroup
      ? formatSagaYear(cardItem)
      : cardItem.releaseYear
        ? String(cardItem.releaseYear)
        : null;
    const isGoldAvg =
      cardItem.hasEleven && cardItem.averageScore !== null && cardItem.averageScore >= 9.8;
    const watchUrl = buildKinokinoWatchUrl(cardItem);
    const effectivePosterUrl = cardItem.isGroup
      ? (firstPart?.posterUrl ?? cardItem.posterUrl)
      : cardItem.posterUrl;
    const effectiveTheme = cardItem.isGroup
      ? (firstPart?.posterTheme ?? cardItem.posterTheme)
      : cardItem.posterTheme;
    const sagaHeading = cardItem.isGroup
      ? formatSagaHeading(cardItem.category, cardItem.title)
      : null;

    const animClass = isPart ? 'kh-expand-right' : 'kh-fade-up';
    const animStyle =
      isPart && typeof options?.partIndex === 'number'
        ? { animationDelay: `${Math.min(options.partIndex, 7) * 45}ms` }
        : undefined;

    return (
      <article
        key={cardItem.id}
        id={`row-${cardItem.id}`}
        style={animStyle}
        onMouseEnter={(e) => {
          if (openCell) return;
          const rect = e.currentTarget.getBoundingClientRect();
          onPreviewEnter?.(cardItem.id, {
            mode: 'card',
            rect: {
              left: rect.left,
              right: rect.right,
              top: rect.top,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            },
            pointerX: e.clientX,
          });
        }}
        onMouseLeave={() => onPreviewLeave?.()}
        className={`${animClass} glass-surface group flex flex-col overflow-hidden transition ${
          isHighlighted
            ? 'ring-2 ring-[var(--accent)]'
            : isExpanded
              ? 'ring-2 ring-[var(--accent)] shadow-lg'
              : isPart
                ? 'border-[var(--accent-border)] ring-1 ring-[var(--accent-soft)] hover:border-[var(--accent)]'
                : 'hover:border-[var(--border-strong)]'
        }`}
      >
        {/* 2:3 Poster Cover with High-Contrast Gradient Scrim */}
        <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
          <PosterArtwork
            title={cardItem.title}
            posterUrl={effectivePosterUrl}
            theme={effectiveTheme}
            size="fill"
          />

          {/* Top Action Row */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-1.5 bg-gradient-to-b from-black/80 via-black/35 to-transparent p-2.5">
            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
              {isPart && (
                <span className="inline-flex items-center rounded-lg border border-[var(--accent-border)] bg-black/75 px-2 py-1 font-mono-num text-[11px] font-extrabold text-[var(--accent-text)] backdrop-blur-sm">
                  #{cardItem.partOrder ?? (options?.partIndex ?? 0) + 1}
                </span>
              )}

              {cardItem.averageScore !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono-num text-xs font-extrabold shadow-md ${
                    isGoldAvg
                      ? 'bg-amber-400 text-amber-950'
                      : cardItem.averageScore >= 8.5
                        ? 'bg-emerald-500/95 text-emerald-950'
                        : 'border border-white/15 bg-black/75 text-white backdrop-blur-sm'
                  }`}
                >
                  {cardItem.averageScore.toFixed(1)}
                  {isGoldAvg && <Flame className="h-3 w-3" />}
                </span>
              )}

              {cardItem.isGroup && (
                <button
                  type="button"
                  onClick={() => onToggleSaga(cardItem.id)}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-mono-num text-[11px] font-bold shadow-md transition active:scale-95 ${
                    isExpanded
                      ? 'kh-btn-primary'
                      : 'border border-white/20 bg-black/75 text-white backdrop-blur-sm hover:border-[var(--accent-border)] hover:bg-black/90'
                  }`}
                >
                  {isExpanded ? (
                    <>
                      <ChevronLeft className="h-3 w-3" />
                      <span>Свернуть сагу</span>
                    </>
                  ) : (
                    <>
                      <Layers className="h-3 w-3" />
                      <span>Сага · {pluralizeParts(cardItem.parts.length)}</span>
                      <ChevronRight className="h-3 w-3" />
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              {watchUrl && (
                <a
                  href={watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Смотреть «${cardItem.title}» на kinokino.vip`}
                  aria-label={`Смотреть ${cardItem.title}`}
                  className="kh-btn-primary inline-flex h-8 w-8 items-center justify-center gap-1 rounded-xl shadow-lg shadow-black/45 transition hover:scale-105 active:scale-95 sm:w-auto sm:px-2.5"
                >
                  <Play className="h-3 w-3 translate-x-[0.5px] fill-current" />
                  {!cardItem.isGroup && (
                    <span className="hidden text-[11px] font-bold sm:inline">Смотреть</span>
                  )}
                </a>
              )}

              {isConfirmingDelete ? (
                <div className="flex items-center gap-1 rounded-xl bg-black/85 p-1 backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(cardItem.id);
                      setConfirmDeleteId(null);
                    }}
                    aria-label="Подтвердить удаление"
                    className="rounded-lg bg-rose-500 p-1 text-white hover:bg-rose-400"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    aria-label="Отменить удаление"
                    className="rounded-lg bg-white/15 p-1 text-white hover:bg-white/25"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(cardItem.id)}
                  title={
                    cardItem.isGroup
                      ? 'Удалить всю сагу'
                      : isPart
                        ? `Удалить часть «${cardItem.title}»`
                        : 'Удалить тайтл'
                  }
                  aria-label={
                    cardItem.isGroup
                      ? 'Удалить всю сагу'
                      : isPart
                        ? `Удалить часть «${cardItem.title}»`
                        : 'Удалить тайтл'
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-black/60 text-white/80 opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:border-rose-400/60 hover:bg-rose-500/85 hover:text-white focus:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Bottom Title Overlay on Dark Scrim */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 pb-3 pt-12">
            {isPart && options?.parentSagaTitle && (
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-white/75">
                <span className="truncate">{options.parentSagaTitle}</span>
                {options.parentSagaId && (
                  <button
                    type="button"
                    onClick={() => onToggleSaga(options.parentSagaId!)}
                    className="shrink-0 text-white/60 transition hover:text-white"
                  >
                    Свернуть
                  </button>
                )}
              </div>
            )}

            {cardItem.isGroup && sagaHeading && (
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-300">
                <Layers className="h-3 w-3 shrink-0" />
                <span className="truncate">{sagaHeading.eyebrow}</span>
              </div>
            )}

            <div className="flex items-baseline justify-between gap-2">
              {cardItem.isGroup && sagaHeading ? (
                <button
                  type="button"
                  onClick={() => onToggleSaga(cardItem.id)}
                  title={sagaHeading.fullText}
                  className="line-clamp-2 text-left text-sm font-extrabold leading-snug text-white transition hover:underline"
                >
                  {sagaHeading.titleText}
                </button>
              ) : isSafeLink(cardItem.externalUrl) ? (
                <a
                  href={cardItem.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="line-clamp-2 text-sm font-bold leading-snug text-white transition hover:underline"
                >
                  {cardItem.title}
                </a>
              ) : (
                <span className="line-clamp-2 text-sm font-bold leading-snug text-white">
                  {cardItem.title}
                </span>
              )}
              {displayYear && (
                <span className="shrink-0 font-mono-num text-[11px] font-medium text-white/75">
                  {displayYear}
                </span>
              )}
            </div>

            {cardItem.genreList.length > 0 && (
              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-white/75">
                {cardItem.genreList.slice(0, 3).map((genre, idx) => {
                  const active = activeGenres.includes(genre);
                  return (
                    <span key={genre} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="opacity-45">·</span>}
                      <button
                        type="button"
                        onClick={() => onToggleGenre(genre)}
                        className={`transition hover:text-white ${
                          active ? 'font-semibold text-amber-300 underline' : ''
                        }`}
                      >
                        {genre}
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Friend Ratings Footer */}
        <div
          className={`grid grid-cols-2 gap-1 border-t border-[var(--border-divider)] bg-[var(--bg-surface)] sm:grid-cols-4 ${
            density === 'compact' ? 'p-1.5' : 'p-1.5 sm:p-2'
          }`}
        >
          {users.map((user) => {
            if (cardItem.isGroup) {
              const agg = cardItem.sagaUserAggregates?.[user.id];
              const partCommentEntries: CommentTooltipEntry[] = cardItem.parts.flatMap((part) => {
                const st = part.statuses[user.id];
                const text = st?.comment?.trim();
                if (!text) return [];
                return [
                  {
                    label: part.title,
                    score: st?.score ?? null,
                    comment: text,
                  },
                ];
              });

              return (
                <button
                  key={user.id}
                  type="button"
                  onMouseEnter={(e) => {
                    if (partCommentEntries.length === 0) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredComment({
                      user,
                      anchorRect: {
                        left: rect.left,
                        top: rect.top,
                        width: rect.width,
                        height: rect.height,
                      },
                      entries: partCommentEntries,
                    });
                  }}
                  onMouseLeave={() => setHoveredComment(null)}
                  onClick={() => onToggleSaga(cardItem.id)}
                  title={
                    partCommentEntries.length > 0
                      ? undefined
                      : `${user.displayName}: средняя по саге`
                  }
                  className="relative flex flex-col items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1 py-1.5 transition hover:border-[var(--accent-border)]"
                >
                  <UserSignatureIcon
                    iconType={user.iconType}
                    accentColor={user.accentColor}
                    avatarUrl={user.avatarUrl}
                    displayName={user.displayName}
                    size={12}
                  />
                  <span className="mt-0.5 inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-[var(--text-primary)]">
                    {agg?.averageScore !== null && agg?.averageScore !== undefined
                      ? agg.averageScore.toFixed(1)
                      : '—'}
                    {partCommentEntries.length > 0 && (
                      <MessageSquareText className="h-2.5 w-2.5 text-[var(--accent-text)]" />
                    )}
                  </span>
                </button>
              );
            }

            const status = cardItem.statuses[user.id];
            const score = status?.score ?? null;
            const comment = status?.comment?.trim() || null;
            const canEdit = editAllMode || user.id === currentUser.id;
            const isOpen = openCell?.itemId === cardItem.id && openCell?.userId === user.id;

            return (
              <div key={user.id} className="relative">
                <button
                  type="button"
                  aria-disabled={!canEdit}
                  onMouseEnter={(e) => {
                    if (!comment || isOpen) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHoveredComment({
                      user,
                      anchorRect: {
                        left: rect.left,
                        top: rect.top,
                        width: rect.width,
                        height: rect.height,
                      },
                      entries: [{ score, comment }],
                    });
                  }}
                  onMouseLeave={() => setHoveredComment(null)}
                  onClick={(e) => {
                    if (!canEdit) return;
                    setHoveredComment(null);
                    openScorePopover(e, cardItem.id, user.id);
                  }}
                  title={
                    comment
                      ? undefined
                      : canEdit
                        ? `${user.displayName}: изменить оценку или комментарий`
                        : `${user.displayName}`
                  }
                  className={`flex w-full flex-col items-center justify-center rounded-lg px-1 py-1.5 transition ${
                    score === 11
                      ? 'masterpiece-glow'
                      : score !== null
                        ? 'border border-[var(--border-subtle)] bg-[var(--bg-score)] text-[var(--text-primary)]'
                        : comment
                          ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'border border-transparent bg-[var(--bg-subtle)] text-[var(--text-faint)]'
                  } ${
                    canEdit
                      ? 'cursor-pointer hover:border-[var(--accent-border)]'
                      : comment
                        ? 'cursor-help opacity-95'
                        : 'cursor-default opacity-85'
                  }`}
                >
                  <UserSignatureIcon
                    iconType={user.iconType}
                    accentColor={user.accentColor}
                    avatarUrl={user.avatarUrl}
                    displayName={user.displayName}
                    size={12}
                  />
                  <span className="mt-0.5 inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold">
                    {score !== null ? score : '-'}
                    {score === 11 && <Flame className="h-2.5 w-2.5" />}
                    {comment && (
                      <MessageSquareText
                        className={`h-2.5 w-2.5 ${
                          score === 11 ? 'opacity-90' : 'text-[var(--accent-text)]'
                        }`}
                      />
                    )}
                  </span>
                </button>

                {isOpen && openCell && (
                  <ScorePopover
                    currentScore={score}
                    currentComment={comment}
                    userName={user.displayName}
                    userNameColor={user.nameColor}
                    userIconType={user.iconType}
                    userAccentColor={user.accentColor}
                    userAvatarUrl={user.avatarUrl}
                    itemContext={{
                      title: cardItem.title,
                      releaseYear: cardItem.releaseYear,
                      posterUrl: cardItem.posterUrl,
                      posterTheme: cardItem.posterTheme,
                    }}
                    anchorRect={openCell.anchorRect}
                    onSave={(nextScore, nextComment, closeAfter = true) => {
                      onRate(cardItem.id, user.id, nextScore, nextComment);
                      if (closeAfter) {
                        setOpenCell(null);
                      }
                    }}
                    onClose={() => setOpenCell(null)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </article>
    );
  };

  return (
    <div className={`grid ${gridCols} ${gridGap}`}>
      {items.map((item) => {
        const isExpanded = item.isGroup && Boolean(expandedSagas[item.id]);

        return (
          <Fragment key={item.id}>
            {renderPosterCard(item, { isSagaExpanded: isExpanded })}

            {/* Right-expanding Saga Part Poster Cards flowing smoothly next to the Saga cover */}
            {isExpanded &&
              item.parts.map((part, idx) =>
                renderPosterCard(part, {
                  parentSagaTitle: item.title,
                  parentSagaId: item.id,
                  partIndex: idx,
                }),
              )}
          </Fragment>
        );
      })}
      {hoveredComment && !openCell && (
        <CommentTooltip
          user={hoveredComment.user}
          anchorRect={hoveredComment.anchorRect}
          entries={hoveredComment.entries}
        />
      )}
    </div>
  );
}
