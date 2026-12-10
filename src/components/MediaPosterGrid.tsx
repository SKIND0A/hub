import { Fragment, useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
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
  onPreviewMove,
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
    const rect = e.currentTarget.getBoundingClientRect();
    setOpenCell({
      itemId,
      userId,
      anchorRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    });
  };

  return (
    <div className={`grid ${gridCols} ${gridGap}`}>
      {items.map((item) => {
        const isHighlighted = highlightedItemId === item.id;
        const isExpanded = item.isGroup && Boolean(expandedSagas[item.id]);
        const firstPart = item.parts[0];
        const watchUrl = buildKinokinoWatchUrl(item);
        const isConfirmingDelete = confirmDeleteId === item.id;
        const isGoldAvg = item.hasEleven && (item.averageScore ?? 0) >= 9.8;
        const displayYear = item.isGroup
          ? formatSagaYear(item)
          : item.releaseYear
            ? String(item.releaseYear)
            : null;

        return (
          <Fragment key={item.id}>
            <article
              id={`row-${item.id}`}
              onMouseEnter={(e) => {
                if (openCell) return;
                const rect = e.currentTarget.getBoundingClientRect();
                onPreviewEnter?.(item.id, {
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
              className={`kh-fade-up glass-surface group flex flex-col overflow-hidden transition ${
                isHighlighted
                  ? 'ring-2 ring-[var(--accent)]'
                  : 'hover:border-[var(--border-strong)]'
              }`}
            >
              {/* 2:3 Poster Cover with High-Contrast Gradient Scrim */}
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-black/40">
                <PosterArtwork
                  title={item.title}
                  posterUrl={item.isGroup ? (firstPart?.posterUrl ?? item.posterUrl) : item.posterUrl}
                  theme={item.isGroup ? (firstPart?.posterTheme ?? item.posterTheme) : item.posterTheme}
                  size="fill"
                />

                {/* Top Action Row */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 bg-gradient-to-b from-black/75 via-black/30 to-transparent p-2.5">
                  <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
                    {item.averageScore !== null && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono-num text-xs font-extrabold shadow-md ${
                          isGoldAvg
                            ? 'bg-amber-400 text-amber-950'
                            : item.averageScore >= 8.5
                              ? 'bg-emerald-500/95 text-emerald-950'
                              : 'bg-black/75 text-white backdrop-blur-sm border border-white/15'
                        }`}
                      >
                        {item.averageScore.toFixed(1)}
                        {isGoldAvg && <Flame className="h-3 w-3" />}
                      </span>
                    )}

                    {item.isGroup && (
                      <button
                        type="button"
                        onClick={() => onToggleSaga(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-black/70 px-2 py-1 font-mono-num text-[11px] font-semibold text-white backdrop-blur-sm transition hover:bg-black/90"
                      >
                        <Layers className="h-3 w-3" />
                        {pluralizeParts(item.parts.length)}
                        {isExpanded ? (
                          <ChevronDown className="h-3 w-3" />
                        ) : (
                          <ChevronRight className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>

                  <div className="pointer-events-auto flex items-center gap-1">
                    {watchUrl && (
                      <a
                        href={watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Смотреть «${item.title}» на kinokino.vip`}
                        aria-label={`Смотреть ${item.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/25 bg-black/70 text-white backdrop-blur-sm transition hover:scale-105 hover:border-transparent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)]"
                      >
                        <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
                      </a>
                    )}

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1 rounded-lg bg-black/80 p-0.5 backdrop-blur-sm">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(item.id);
                            setConfirmDeleteId(null);
                          }}
                          aria-label="Подтвердить удаление"
                          className="rounded-md bg-rose-500 p-1 text-white hover:bg-rose-400"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          aria-label="Отменить удаление"
                          className="rounded-md bg-white/15 p-1 text-white hover:bg-white/25"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        title={item.isGroup ? 'Удалить всю сагу' : 'Удалить тайтл'}
                        aria-label={item.isGroup ? 'Удалить всю сагу' : 'Удалить тайтл'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/60 text-white/75 opacity-0 backdrop-blur-sm transition group-hover:opacity-100 hover:border-rose-400/60 hover:bg-rose-500/80 hover:text-white focus:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Bottom Title Overlay on Dark Scrim */}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-3 pb-3 pt-12">
                  <div className="flex items-baseline justify-between gap-2">
                    {item.isGroup ? (
                      <button
                        type="button"
                        onClick={() => onToggleSaga(item.id)}
                        className="line-clamp-2 text-left text-sm font-bold leading-snug text-white transition hover:underline"
                      >
                        {item.title}
                      </button>
                    ) : isSafeLink(item.externalUrl) ? (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="line-clamp-2 text-sm font-bold leading-snug text-white transition hover:underline"
                      >
                        {item.title}
                      </a>
                    ) : (
                      <span className="line-clamp-2 text-sm font-bold leading-snug text-white">
                        {item.title}
                      </span>
                    )}
                    {displayYear && (
                      <span className="shrink-0 font-mono-num text-[11px] font-medium text-white/75">
                        {displayYear}
                      </span>
                    )}
                  </div>

                  {item.genreList.length > 0 && (
                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-white/75">
                      {item.genreList.slice(0, 3).map((genre, idx) => {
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
                  if (item.isGroup) {
                    const agg = item.sagaUserAggregates?.[user.id];
                    const partCommentEntries: CommentTooltipEntry[] = item.parts.flatMap((part) => {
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
                        onClick={() => onToggleSaga(item.id)}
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

                  const status = item.statuses[user.id];
                  const score = status?.score ?? null;
                  const comment = status?.comment?.trim() || null;
                  const canEdit = editAllMode || user.id === currentUser.id;
                  const isOpen = openCell?.itemId === item.id && openCell?.userId === user.id;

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
                          openScorePopover(e, item.id, user.id);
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
                          anchorRect={openCell.anchorRect}
                          onSave={(nextScore, nextComment, closeAfter = true) => {
                            onRate(item.id, user.id, nextScore, nextComment);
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

            {/* Expanded Saga Parts Panel (full grid width) */}
            {isExpanded && (
              <div className="col-span-full glass-surface overflow-hidden p-4">
                <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-divider)] pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Layers className="h-4 w-4 text-[var(--accent-text)]" />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {item.title} — части саги ({item.parts.length})
                    </h3>
                    {displayYear && (
                      <span className="font-mono-num text-xs text-[var(--text-muted)]">
                        {displayYear}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleSaga(item.id)}
                    className="kh-btn-secondary px-2.5 py-1 text-xs font-medium"
                  >
                    Свернуть
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-divider)]">
                  {item.parts.map((part) => {
                    const partWatchUrl = buildKinokinoWatchUrl(part);
                    return (
                      <div
                        key={part.id}
                        id={`row-${part.id}`}
                        onMouseEnter={(e) => {
                          if (openCell) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          onPreviewEnter?.(part.id, {
                            mode: 'row',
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
                        onMouseMove={(e) => onPreviewMove?.(e.clientX)}
                        onMouseLeave={() => onPreviewLeave?.()}
                        className={`flex flex-col gap-2.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 ${
                          highlightedItemId === part.id
                            ? 'rounded-lg bg-[var(--accent-highlight)] px-2'
                            : ''
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {partWatchUrl && (
                            <a
                              href={partWatchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Смотреть «${part.title}»`}
                              className="kh-btn-accent flex h-8 w-8 shrink-0 items-center justify-center"
                            >
                              <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
                            </a>
                          )}
                          <PosterArtwork
                            title={part.title}
                            posterUrl={part.posterUrl}
                            theme={part.posterTheme}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <span className="font-mono-num text-xs text-[var(--text-faint)]">
                                {part.partOrder ?? '•'}.
                              </span>
                              {isSafeLink(part.externalUrl) ? (
                                <a
                                  href={part.externalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent-text)]"
                                >
                                  {part.title}
                                  <ExternalLink className="h-3 w-3 text-[var(--text-faint)]" />
                                </a>
                              ) : (
                                <span className="text-sm font-semibold text-[var(--text-primary)]">
                                  {part.title}
                                </span>
                              )}
                              {part.releaseYear && (
                                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                                  {part.releaseYear}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {users.map((user) => {
                            const status = part.statuses[user.id];
                            const score = status?.score ?? null;
                            const comment = status?.comment?.trim() || null;
                            const canEdit = editAllMode || user.id === currentUser.id;
                            const isOpen =
                              openCell?.itemId === part.id && openCell?.userId === user.id;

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
                                    openScorePopover(e, part.id, user.id);
                                  }}
                                  className={`inline-flex min-w-[54px] items-center justify-center gap-1 rounded-lg px-2 py-1 font-mono-num text-xs font-semibold transition ${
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
                                  <span>{score ?? '-'}</span>
                                  {score === 11 && <Flame className="h-3 w-3" />}
                                  {comment && (
                                    <MessageSquareText
                                      className={`h-3 w-3 ${
                                        score === 11 ? 'opacity-90' : 'text-[var(--accent-text)]'
                                      }`}
                                    />
                                  )}
                                </button>

                                {isOpen && openCell && (
                                  <ScorePopover
                                    currentScore={score}
                                    currentComment={comment}
                                    userName={user.displayName}
                                    userNameColor={user.nameColor}
                                    anchorRect={openCell.anchorRect}
                                    onSave={(nextScore, nextComment, closeAfter = true) => {
                                      onRate(part.id, user.id, nextScore, nextComment);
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

                          <div className="ml-1 flex items-center pl-1.5 border-l border-[var(--border-divider)]">
                            {confirmDeleteId === part.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDelete(part.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  title="Подтвердить удаление части"
                                  aria-label="Подтвердить удаление части"
                                  className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] p-1 text-[var(--danger-text)] transition hover:brightness-110"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  title="Отменить удаление"
                                  aria-label="Отменить удаление"
                                  className="kh-btn-secondary p-1"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(part.id)}
                                title={`Удалить часть «${part.title}»`}
                                aria-label={`Удалить часть «${part.title}»`}
                                className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--danger-bg)] hover:text-[var(--danger-icon)]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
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
