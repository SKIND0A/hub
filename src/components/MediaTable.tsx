import { Fragment, useEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Flame,
  Layers,
  MessageSquareText,
  Play,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import type { MediaItemWithDetails, PublicUser } from '../types/media';
import type { DensityMode } from '../types/appearance';
import { PosterArtwork } from './PosterArtwork';
import { UserSignatureIcon } from './UserBadge';
import { ScorePopover, type AnchorRect } from './ScorePopover';
import { CommentTooltip, type CommentTooltipEntry } from './CommentTooltip';
import {
  WATCHABLE_CATEGORIES,
  buildKinokinoWatchUrl,
  formatLinkLabel,
  formatSagaYear,
  isSafeLink,
  pluralizeParts,
} from '../utils/mediaHelpers';

export type SortMode =
  | 'default'
  | 'unwatched_by_me'
  | 'avg_desc'
  | 'avg_asc'
  | 'title_asc'
  | 'year_desc';

interface MediaTableProps {
  items: MediaItemWithDetails[];
  users: PublicUser[];
  currentUser: PublicUser;
  editAllMode: boolean;
  compactLayout?: boolean;
  density?: DensityMode;
  expandedSagas: Record<string, boolean>;
  highlightedItemId: string | null;
  sortMode: SortMode;
  activeGenres: string[];
  onToggleSaga: (sagaId: string) => void;
  onToggleGenre: (genre: string) => void;
  onSortChange: (next: SortMode) => void;
  onRate: (
    mediaItemId: string,
    targetUserId: string,
    score: number | null,
    comment?: string | null,
  ) => void;
  onDelete: (mediaItemId: string) => void;
  onOpenAddModal: () => void;
}

export function MediaTable({
  items,
  users,
  currentUser,
  editAllMode,
  compactLayout = false,
  density = 'comfortable',
  expandedSagas,
  highlightedItemId,
  sortMode,
  activeGenres,
  onToggleSaga,
  onToggleGenre,
  onSortChange,
  onRate,
  onDelete,
  onOpenAddModal,
}: MediaTableProps) {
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

  const isDense = compactLayout || density === 'compact';
  const cellPy = isDense ? 'py-2' : 'py-3';
  const posterSize = compactLayout ? 'xs' : 'sm';

  const cycleAvgSort = () => {
    if (sortMode === 'avg_desc') onSortChange('avg_asc');
    else if (sortMode === 'avg_asc') onSortChange('default');
    else onSortChange('avg_desc');
  };

  const cycleTitleSort = () => {
    if (sortMode === 'title_asc') onSortChange('default');
    else onSortChange('title_asc');
  };

  const renderAverageBadge = (avg: number | null, hasEleven: boolean) => {
    if (avg === null) {
      return <span className="font-mono-num text-sm text-[var(--text-faint)]">—</span>;
    }
    const isGold = hasEleven && avg >= 9.8;
    return (
      <span
        className={`inline-flex min-w-[56px] items-center justify-center gap-1 rounded-lg px-2.5 py-1 font-mono-num text-xs font-bold ${
          isGold
            ? 'masterpiece-glow'
            : avg >= 8.5
              ? 'kh-score-high'
              : avg >= 6.5
                ? 'kh-score-mid'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
        }`}
      >
        {avg.toFixed(1)}
        {isGold && <Flame className="h-3.5 w-3.5" />}
      </span>
    );
  };

  const renderScoreCell = (item: MediaItemWithDetails, user: PublicUser) => {
    const status = item.statuses[user.id];
    const score = status?.score ?? null;
    const comment = status?.comment?.trim() || null;
    const canEdit = editAllMode || user.id === currentUser.id;
    const isOpen = openCell?.itemId === item.id && openCell?.userId === user.id;

    return (
      <td key={user.id} className={`relative px-2.5 ${cellPy} text-center align-middle`}>
        <button
          type="button"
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
            if (isOpen) {
              setOpenCell(null);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            setOpenCell({
              itemId: item.id,
              userId: user.id,
              anchorRect: {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
              },
            });
          }}
          aria-disabled={!canEdit}
          title={
            comment
              ? undefined
              : canEdit
                ? `Изменить оценку или добавить комментарий (${user.displayName})`
                : `Оценку может менять только ${user.displayName}`
          }
          className={`inline-flex min-w-[60px] items-center justify-center gap-1.5 rounded-lg px-2.5 ${
            isDense ? 'py-1' : 'py-1.5'
          } font-mono-num text-xs font-semibold transition ${
            score === 11
              ? 'masterpiece-glow'
              : score !== null
                ? 'border border-[var(--border-subtle)] bg-[var(--bg-score)] text-[var(--text-primary)]'
                : comment
                  ? 'border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border border-transparent text-[var(--text-faint)]'
          } ${
            canEdit
              ? 'cursor-pointer hover:border-[var(--accent-border)] hover:bg-[var(--bg-hover)]'
              : comment
                ? 'cursor-help opacity-95'
                : 'cursor-default opacity-85'
          }`}
        >
          {score !== null ? (
            <>
              <UserSignatureIcon
                iconType={user.iconType}
                accentColor={user.accentColor}
                avatarUrl={user.avatarUrl}
                displayName={user.displayName}
                size={13}
              />
              <span>{score}</span>
              {score === 11 && <Flame className="h-3.5 w-3.5" />}
            </>
          ) : (
            <span>-</span>
          )}
          {comment && (
            <MessageSquareText
              className={`h-3 w-3 shrink-0 ${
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
              onRate(item.id, user.id, nextScore, nextComment);
              if (closeAfter) {
                setOpenCell(null);
              }
            }}
            onClose={() => setOpenCell(null)}
          />
        )}
      </td>
    );
  };

  const renderDeleteCell = (
    itemId: string,
    tooltip = 'Удалить тайтл',
    emphasize = false,
  ) => {
    const isConfirming = confirmDeleteId === itemId;
    return (
      <td className={`px-2.5 ${cellPy} text-center align-middle`}>
        {isConfirming ? (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onDelete(itemId);
                setConfirmDeleteId(null);
              }}
              title="Подтвердить удаление"
              aria-label="Подтвердить удаление"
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
            onClick={() => setConfirmDeleteId(itemId)}
            title={tooltip}
            aria-label={tooltip}
            className={`rounded-lg p-1.5 transition hover:bg-[var(--danger-bg)] hover:text-[var(--danger-icon)] ${
              emphasize ? 'text-[var(--text-muted)]' : 'text-[var(--text-faint)]'
            }`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </td>
    );
  };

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

  const showWatchColumn = items.some((i) => WATCHABLE_CATEGORIES.has(i.category));

  const renderWatchCell = (item: MediaItemWithDetails, compact = false) => {
    if (!showWatchColumn) return null;
    const watchUrl = buildKinokinoWatchUrl(item);
    const smallBtn = compact || isDense;

    return (
      <td className={`${cellPy} pl-3 pr-1 text-center align-middle`}>
        {watchUrl ? (
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`Смотреть «${item.title}» на kinokino.vip`}
            aria-label={`Смотреть ${item.title}`}
            className={`inline-flex items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)] transition hover:border-transparent hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] ${
              smallBtn ? 'h-8 w-8' : 'h-9 w-9'
            }`}
          >
            <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
          </a>
        ) : (
          <span
            title="Нет ссылки Кинопоиска"
            className={`inline-flex items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-faint)] opacity-45 ${
              smallBtn ? 'h-8 w-8' : 'h-9 w-9'
            }`}
          >
            <Play className="h-3.5 w-3.5 translate-x-[1px] fill-current" />
          </span>
        )}
      </td>
    );
  };

  return (
    <div className="glass-surface overflow-visible">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold tracking-wider text-[var(--text-muted)]">
              {showWatchColumn && (
                <th className="w-[48px] py-3 pl-3 pr-1 text-center" aria-label="Смотреть" />
              )}
              <th className={`${compactLayout ? 'w-[56px]' : 'w-[70px]'} px-3 py-3 font-mono-num`}>
                Постер
              </th>
              <th className="px-3 py-3">
                <button
                  type="button"
                  onClick={cycleTitleSort}
                  className="inline-flex items-center gap-1.5 text-left text-[11px] font-semibold tracking-wider text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  Название и жанры
                  <ArrowUpDown
                    className={`h-3.5 w-3.5 ${sortMode === 'title_asc' ? 'text-[var(--accent-text)]' : ''}`}
                  />
                </button>
              </th>
              {users.map((user) => (
                <th key={user.id} className="px-2.5 py-3 text-center">
                  <div className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <UserSignatureIcon
                      iconType={user.iconType}
                      accentColor={user.accentColor}
                      avatarUrl={user.avatarUrl}
                      displayName={user.displayName}
                      size={18}
                    />
                    <span
                      style={user.nameColor ? { color: user.nameColor } : undefined}
                      className={`text-xs font-semibold ${
                        user.id === currentUser.id
                          ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-4'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {user.displayName}
                    </span>
                  </div>
                </th>
              ))}
              <th className="px-3 py-3 text-center">
                <button
                  type="button"
                  onClick={cycleAvgSort}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-[11px] font-semibold tracking-wider text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  Средний балл
                  <ArrowUpDown
                    className={`h-3.5 w-3.5 ${
                      sortMode === 'avg_desc' || sortMode === 'avg_asc'
                        ? 'text-[var(--accent-text)]'
                        : ''
                    }`}
                  />
                </button>
              </th>
              <th className="w-[58px] px-2.5 py-3 text-center">Упр.</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[var(--border-divider)]">
            {items.map((item) => {
              const isHighlighted = highlightedItemId === item.id;

              if (item.isGroup) {
                const isExpanded = Boolean(expandedSagas[item.id]);
                const firstPart = item.parts[0];
                const sagaYear = formatSagaYear(item);

                return (
                  <Fragment key={item.id}>
                    <tr
                      id={`row-${item.id}`}
                      className={`kh-fade-up group transition-colors ${
                        isHighlighted
                          ? 'bg-[var(--accent-highlight)]'
                          : 'bg-[var(--bg-row-alt)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {renderWatchCell(item)}
                      <td className={`px-3 ${cellPy} align-middle`}>
                        <PosterArtwork
                          title={item.title}
                          posterUrl={firstPart?.posterUrl ?? item.posterUrl}
                          theme={firstPart?.posterTheme ?? item.posterTheme}
                          size={posterSize}
                          enableHoverPreview
                        />
                      </td>

                      <td className={`px-3 ${cellPy} align-middle`}>
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleSaga(item.id)}
                            aria-expanded={isExpanded}
                            className="kh-btn-secondary mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <button
                                type="button"
                                onClick={() => onToggleSaga(item.id)}
                                className={`text-left font-bold text-[var(--text-primary)] transition hover:text-[var(--accent-text)] ${
                                  compactLayout ? 'text-sm' : 'text-[15px]'
                                }`}
                              >
                                {item.title}
                              </button>
                              {sagaYear && (
                                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                                  {sagaYear}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 font-mono-num text-xs text-[var(--accent-text)]">
                                <Layers className="h-3 w-3" />
                                {pluralizeParts(item.parts.length)}
                              </span>
                            </div>

                            {item.genreList.length > 0 && (
                              <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                                {item.genreList.map((genre, idx) => {
                                  const active = activeGenres.includes(genre);
                                  return (
                                    <span key={genre} className="inline-flex items-center gap-1.5">
                                      {idx > 0 && <span className="opacity-45">·</span>}
                                      <button
                                        type="button"
                                        onClick={() => onToggleGenre(genre)}
                                        className={`transition hover:text-[var(--text-primary)] ${
                                          active
                                            ? 'font-semibold text-[var(--accent-text)] underline'
                                            : ''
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
                      </td>

                      {users.map((user) => {
                        const agg = item.sagaUserAggregates?.[user.id];
                        const partCommentEntries: CommentTooltipEntry[] = item.parts.flatMap(
                          (part) => {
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
                          },
                        );

                        return (
                          <td key={user.id} className={`px-2.5 ${cellPy} text-center align-middle`}>
                            {agg && agg.averageScore !== null ? (
                              <button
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
                                className="inline-flex flex-col items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-score)] px-2.5 py-1 transition hover:border-[var(--accent-border)]"
                              >
                                <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-[var(--text-primary)]">
                                  <UserSignatureIcon
                                    iconType={user.iconType}
                                    accentColor={user.accentColor}
                                    avatarUrl={user.avatarUrl}
                                    displayName={user.displayName}
                                    size={12}
                                  />
                                  {agg.averageScore.toFixed(1)}
                                  {agg.hasEleven && <Flame className="h-3 w-3 text-amber-400" />}
                                  {partCommentEntries.length > 0 && (
                                    <MessageSquareText className="h-3 w-3 text-[var(--accent-text)]" />
                                  )}
                                </span>
                                <span className="font-mono-num text-[10px] text-[var(--text-muted)]">
                                  ({agg.ratedCount}/{agg.totalParts})
                                </span>
                              </button>
                            ) : partCommentEntries.length > 0 ? (
                              <button
                                type="button"
                                onMouseEnter={(e) => {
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
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-1 text-xs text-[var(--accent-text)]"
                              >
                                <MessageSquareText className="h-3 w-3" />
                              </button>
                            ) : (
                              <span className="font-mono-num text-xs text-[var(--text-faint)]">
                                -
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className={`px-3 ${cellPy} text-center align-middle`}>
                        {renderAverageBadge(item.averageScore, item.hasEleven)}
                      </td>

                      {renderDeleteCell(item.id, 'Удалить всю сагу')}
                    </tr>

                    {isExpanded &&
                      item.parts.map((part) => {
                        const partHighlighted = highlightedItemId === part.id;
                        return (
                          <tr
                            key={part.id}
                            id={`row-${part.id}`}
                            className={`transition-colors ${
                              partHighlighted
                                ? 'bg-[var(--accent-highlight)]'
                                : 'bg-[var(--bg-row-child)] hover:bg-[var(--bg-hover)]'
                            }`}
                          >
                            {renderWatchCell(part, true)}
                            <td className="py-2 pl-6 pr-3 align-middle">
                              <PosterArtwork
                                title={part.title}
                                posterUrl={part.posterUrl}
                                theme={part.posterTheme}
                                size="xs"
                                enableHoverPreview
                              />
                            </td>

                            <td className="px-3 py-2 align-middle">
                              <div className="flex flex-wrap items-baseline gap-x-2">
                                <span className="font-mono-num text-xs text-[var(--text-faint)]">
                                  {part.partOrder ?? '•'}.
                                </span>
                                {isSafeLink(part.externalUrl) ? (
                                  <a
                                    href={part.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] transition hover:text-[var(--accent-text)]"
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
                              {!compactLayout && (
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                                  {part.originalTitle && <span>{part.originalTitle}</span>}
                                  {isSafeLink(part.externalUrl) && (
                                    <a
                                      href={part.externalUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[var(--text-muted)] transition hover:text-[var(--accent-text)]"
                                    >
                                      {formatLinkLabel(part.externalUrl)}
                                      <ExternalLink className="h-2.5 w-2.5" />
                                    </a>
                                  )}
                                </div>
                              )}
                            </td>

                            {users.map((user) => renderScoreCell(part, user))}

                            <td className="px-3 py-2 text-center align-middle">
                              {renderAverageBadge(part.averageScore, part.hasEleven)}
                            </td>

                            {renderDeleteCell(part.id, `Удалить часть «${part.title}»`, true)}
                          </tr>
                        );
                      })}
                  </Fragment>
                );
              }

              return (
                <tr
                  key={item.id}
                  id={`row-${item.id}`}
                  className={`kh-fade-up transition-colors ${
                    isHighlighted
                      ? 'bg-[var(--accent-highlight)]'
                      : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {renderWatchCell(item)}
                  <td className={`px-3 ${cellPy} align-middle`}>
                    <PosterArtwork
                      title={item.title}
                      posterUrl={item.posterUrl}
                      theme={item.posterTheme}
                      size={posterSize}
                      enableHoverPreview
                    />
                  </td>

                  <td className={`px-3 ${cellPy} align-middle`}>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      {isSafeLink(item.externalUrl) ? (
                        <a
                          href={item.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 font-bold text-[var(--text-primary)] transition hover:text-[var(--accent-text)] ${
                            compactLayout ? 'text-sm' : 'text-[15px]'
                          }`}
                        >
                          {item.title}
                          <ExternalLink className="h-3.5 w-3.5 text-[var(--text-faint)]" />
                        </a>
                      ) : (
                        <span
                          className={`font-bold text-[var(--text-primary)] ${
                            compactLayout ? 'text-sm' : 'text-[15px]'
                          }`}
                        >
                          {item.title}
                        </span>
                      )}
                      {item.releaseYear && (
                        <span className="font-mono-num text-xs text-[var(--text-muted)]">
                          {item.releaseYear}
                        </span>
                      )}
                    </div>

                    {compactLayout ? (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                        {item.originalTitle && (
                          <span className="truncate max-w-[200px]">{item.originalTitle}</span>
                        )}
                        {item.originalTitle && item.genreList.length > 0 && (
                          <span className="opacity-40">·</span>
                        )}
                        {item.genreList.slice(0, 4).map((genre, idx) => {
                          const active = activeGenres.includes(genre);
                          return (
                            <span key={genre} className="inline-flex items-center gap-1.5">
                              {idx > 0 && <span className="opacity-40">·</span>}
                              <button
                                type="button"
                                onClick={() => onToggleGenre(genre)}
                                className={`transition hover:text-[var(--text-primary)] ${
                                  active
                                    ? 'font-semibold text-[var(--accent-text)] underline'
                                    : ''
                                }`}
                              >
                                {genre}
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-muted)]">
                          {item.originalTitle && <span>{item.originalTitle}</span>}
                          {isSafeLink(item.externalUrl) && (
                            <a
                              href={item.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[var(--text-muted)] transition hover:text-[var(--accent-text)]"
                            >
                              {formatLinkLabel(item.externalUrl)}
                              <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                        </div>

                        {item.genreList.length > 0 && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                            {item.genreList.map((genre, idx) => {
                              const active = activeGenres.includes(genre);
                              return (
                                <span key={genre} className="inline-flex items-center gap-1.5">
                                  {idx > 0 && <span className="opacity-45">·</span>}
                                  <button
                                    type="button"
                                    onClick={() => onToggleGenre(genre)}
                                    className={`transition hover:text-[var(--text-primary)] ${
                                      active
                                        ? 'font-semibold text-[var(--accent-text)] underline'
                                        : ''
                                    }`}
                                  >
                                    {genre}
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </td>

                  {users.map((user) => renderScoreCell(item, user))}

                  <td className={`px-3 ${cellPy} text-center align-middle`}>
                    {renderAverageBadge(item.averageScore, item.hasEleven)}
                  </td>

                  {renderDeleteCell(item.id)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="h-28 border-t border-[var(--border-divider)]" aria-hidden="true" />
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
