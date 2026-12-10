import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ExternalLink,
  Flame,
  Layers,
  MessageSquareText,
  Play,
  X,
} from 'lucide-react';
import type {
  MediaCategory,
  MediaItemWithDetails,
  PublicUser,
} from '../types/media';
import type { PreviewAnchor } from '../hooks/useDesktopHoverPreview';
import { PosterArtwork } from './PosterArtwork';
import { UserSignatureIcon } from './UserBadge';
import {
  buildKinokinoWatchUrl,
  formatLinkLabel,
  formatSagaYear,
  isSafeLink,
  pluralizeParts,
} from '../utils/mediaHelpers';
import { formatSagaHeading } from '../utils/saga';

const CATEGORY_SINGULAR: Record<MediaCategory, string> = {
  MOVIE: 'Фильм',
  SERIES: 'Сериал',
  ANIME: 'Аниме',
  CARTOON: 'Мультфильм',
  GAME: 'Игра',
  BOOK: 'Книга',
};

const CARD_WIDTH = 396;
const VIEWPORT_MARGIN = 16;
const CARD_GAP = 14;
const ROW_POINTER_GAP = 22;

interface MediaPreviewCardProps {
  item: MediaItemWithDetails;
  anchor: PreviewAnchor;
  users: PublicUser[];
  currentUserId: string;
  isVisible: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClose: () => void;
}

function isSafeImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function computePosition(
  anchor: PreviewAnchor,
  cardWidth: number,
  cardHeight: number,
): { left: number; top: number; side: 'right' | 'left' } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left: number;
  let side: 'right' | 'left' = 'right';

  if (anchor.mode === 'card') {
    // Open immediately to the right of the hovered poster card; flip left if near right edge
    if (anchor.rect.right + CARD_GAP + cardWidth + VIEWPORT_MARGIN <= vw) {
      left = anchor.rect.right + CARD_GAP;
      side = 'right';
    } else if (anchor.rect.left - CARD_GAP - cardWidth >= VIEWPORT_MARGIN) {
      left = anchor.rect.left - CARD_GAP - cardWidth;
      side = 'left';
    } else {
      left = Math.max(VIEWPORT_MARGIN, vw - cardWidth - VIEWPORT_MARGIN);
      side = 'right';
    }
  } else {
    // Table row: open right beside the hovered poster/cursor spot; flip left if near right edge
    if (anchor.pointerX + ROW_POINTER_GAP + cardWidth + VIEWPORT_MARGIN <= vw) {
      left = anchor.pointerX + ROW_POINTER_GAP;
      side = 'right';
    } else if (anchor.pointerX - ROW_POINTER_GAP - cardWidth >= VIEWPORT_MARGIN) {
      left = anchor.pointerX - ROW_POINTER_GAP - cardWidth;
      side = 'left';
    } else {
      left = Math.max(VIEWPORT_MARGIN, vw - cardWidth - VIEWPORT_MARGIN);
      side = 'right';
    }
  }

  const maxLeft = Math.max(VIEWPORT_MARGIN, vw - cardWidth - VIEWPORT_MARGIN);
  left = Math.min(Math.max(VIEWPORT_MARGIN, left), maxLeft);

  const anchorCenterY = anchor.rect.top + anchor.rect.height / 2;
  const desiredTop = anchorCenterY - cardHeight / 2;
  const maxTop = Math.max(VIEWPORT_MARGIN, vh - cardHeight - VIEWPORT_MARGIN);
  const top = Math.min(Math.max(VIEWPORT_MARGIN, desiredTop), maxTop);

  return { left, top, side };
}

export function MediaPreviewCard({
  item,
  anchor,
  users,
  currentUserId,
  isVisible,
  onMouseEnter,
  onMouseLeave,
  onClose,
}: MediaPreviewCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number; side: 'right' | 'left' }>(() =>
    computePosition(anchor, CARD_WIDTH, 420),
  );

  useLayoutEffect(() => {
    const el = cardRef.current;
    const width = el?.offsetWidth || CARD_WIDTH;
    const height = el?.offsetHeight || 420;
    setPos(computePosition(anchor, width, height));
  }, [anchor, item.id]);

  const firstPart = item.isGroup ? item.parts[0] : undefined;
  const effectivePosterUrl = item.isGroup
    ? (firstPart?.posterUrl ?? item.posterUrl)
    : item.posterUrl;
  const effectiveTheme = item.isGroup
    ? (firstPart?.posterTheme ?? item.posterTheme)
    : item.posterTheme;
  const displayYear = item.isGroup
    ? formatSagaYear(item)
    : item.releaseYear
      ? String(item.releaseYear)
      : null;
  const categoryLabel = CATEGORY_SINGULAR[item.category] ?? 'Тайтл';
  const watchUrl = buildKinokinoWatchUrl(item);
  const hasExternalUrl = isSafeLink(item.externalUrl);
  const isGoldAvg = item.hasEleven && item.averageScore !== null && item.averageScore >= 9.8;

  // Build unified per-member evaluation list
  const memberEntries = users.map((user) => {
    if (item.isGroup) {
      const agg = item.sagaUserAggregates?.[user.id];
      const partComments = item.parts.flatMap((part) => {
        const st = part.statuses[user.id];
        const text = st?.comment?.trim();
        if (!text) return [];
        return [
          {
            partTitle: part.title,
            score: st?.score ?? null,
            comment: text,
          },
        ];
      });
      return {
        user,
        score: agg?.averageScore ?? null,
        isExactScore: false,
        hasEleven: Boolean(agg?.hasEleven),
        ratedPartsLabel:
          agg && agg.ratedCount > 0 ? `${agg.ratedCount}/${agg.totalParts}` : null,
        singleComment: null as string | null,
        partComments,
      };
    }

    const st = item.statuses[user.id];
    const score = st?.score ?? null;
    const comment = st?.comment?.trim() || null;
    return {
      user,
      score,
      isExactScore: true,
      hasEleven: score === 11,
      ratedPartsLabel: null as string | null,
      singleComment: comment,
      partComments: [] as Array<{ partTitle: string; score: number | null; comment: string }>,
    };
  });

  const activeEntries = memberEntries
    .filter((entry) => entry.score !== null || entry.singleComment || entry.partComments.length > 0)
    .sort((a, b) => {
      const aHasComment = Boolean(a.singleComment || a.partComments.length > 0);
      const bHasComment = Boolean(b.singleComment || b.partComments.length > 0);
      const scoreDiff = (b.score ?? -1) - (a.score ?? -1);
      if (scoreDiff !== 0) return scoreDiff;
      if (aHasComment !== bHasComment) return aHasComment ? -1 : 1;
      return a.user.displayName.localeCompare(b.user.displayName, 'ru');
    });

  const unratedUsers = memberEntries
    .filter((entry) => entry.score === null && !entry.singleComment && entry.partComments.length === 0)
    .map((entry) => entry.user);

  const totalCommentsCount = memberEntries.reduce(
    (sum, entry) => sum + (entry.singleComment ? 1 : 0) + entry.partComments.length,
    0,
  );

  const ratedMembersCount = memberEntries.filter((entry) => entry.score !== null).length;

  const hiddenTranslate = pos.side === 'right' ? '-translate-x-3' : 'translate-x-3';

  return createPortal(
    <aside
      ref={cardRef}
      aria-label={`Карточка тайтла: ${item.title}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        width: `${CARD_WIDTH}px`,
        boxShadow: 'var(--popover-shadow)',
        transition:
          'transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease, left 180ms cubic-bezier(0.16, 1, 0.3, 1), top 180ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
      className={`fixed z-[85] hidden max-h-[min(580px,calc(100vh-32px))] flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-popover)] backdrop-blur-xl lg:flex ${
        isVisible
          ? 'pointer-events-auto translate-x-0 scale-100 opacity-100'
          : `pointer-events-none ${hiddenTranslate} scale-[0.97] opacity-0`
      }`}
    >
      <div key={item.id} className="kh-preview-swap flex min-h-0 flex-1 flex-col">
        {/* Cinematic Backdrop Header */}
        <div className="relative shrink-0 overflow-hidden border-b border-[var(--border-divider)] px-4 pb-3.5 pt-4">
          {isSafeImageUrl(effectivePosterUrl) && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <img
                src={effectivePosterUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full scale-110 object-cover opacity-20 blur-2xl"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, var(--bg-popover) 92%)',
                }}
              />
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть карточку"
            className="kh-btn-secondary absolute right-3 top-3 z-10 flex h-7 w-7 items-center justify-center rounded-lg"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          <div className="relative flex items-start gap-3.5 pr-7">
            <div className="aspect-[2/3] w-[82px] shrink-0 overflow-hidden rounded-xl border border-[var(--border-strong)] shadow-lg">
              <PosterArtwork
                title={item.title}
                posterUrl={effectivePosterUrl}
                theme={effectiveTheme}
                size="fill"
              />
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              {(() => {
                const sagaHeading = item.isGroup
                  ? formatSagaHeading(item.category, item.title)
                  : null;
                return (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <span className={item.isGroup ? 'font-semibold text-[var(--accent-text)]' : ''}>
                        {sagaHeading ? sagaHeading.eyebrow : categoryLabel}
                      </span>
                      {item.isGroup && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{pluralizeParts(item.parts.length)}</span>
                        </>
                      )}
                      {displayYear && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{displayYear}</span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-1 text-base font-extrabold leading-snug text-[var(--text-primary)] [text-wrap:balance]">
                      {sagaHeading ? sagaHeading.titleText : item.title}
                    </h3>
                  </>
                );
              })()}

              {item.originalTitle && (
                <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                  {item.originalTitle}
                </p>
              )}

              {item.genreList.length > 0 && (
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {item.genreList.join(' · ')}
                </p>
              )}

              {/* Club Average Score Summary */}
              <div className="mt-2.5 flex items-center gap-2.5">
                {item.averageScore !== null ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-0.5 font-mono-num text-sm font-extrabold ${
                      isGoldAvg
                        ? 'masterpiece-glow'
                        : item.averageScore >= 8.5
                          ? 'kh-score-high'
                          : item.averageScore >= 6.5
                            ? 'kh-score-mid'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {item.averageScore.toFixed(1)}
                    {isGoldAvg && <Flame className="h-3.5 w-3.5" />}
                  </span>
                ) : (
                  <span className="font-mono-num text-xs font-semibold text-[var(--text-faint)]">
                    Нет оценок
                  </span>
                )}

                <div className="text-[11px] leading-tight text-[var(--text-muted)]">
                  <div className="font-mono-num font-semibold text-[var(--text-secondary)]">
                    {ratedMembersCount} из {users.length} оценили
                  </div>
                  {totalCommentsCount > 0 && (
                    <div className="mt-0.5 font-mono-num text-[var(--accent-text)]">
                      {totalCommentsCount}{' '}
                      {totalCommentsCount === 1
                        ? 'комментарий'
                        : totalCommentsCount < 5
                          ? 'комментария'
                          : 'комментариев'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {(watchUrl || hasExternalUrl) && (
            <div className="relative mt-3 flex items-center gap-2">
              {watchUrl && (
                <a
                  href={watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="kh-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Смотреть
                </a>
              )}
              {hasExternalUrl && (
                <a
                  href={item.externalUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="kh-btn-secondary inline-flex flex-1 items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
                >
                  <span>{formatLinkLabel(item.externalUrl!)}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Ratings & Comments Body */}
        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              Оценки и комментарии
            </span>
            {totalCommentsCount > 0 && (
              <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[var(--text-muted)]">
                <MessageSquareText className="h-3 w-3 text-[var(--accent-text)]" />
                {totalCommentsCount}
              </span>
            )}
          </div>

          {activeEntries.length > 0 ? (
            <div className="divide-y divide-[var(--border-divider)]">
              {activeEntries.map((entry) => {
                const isMe = entry.user.id === currentUserId;
                const scoreClass =
                  entry.score === 11 || (entry.hasEleven && (entry.score ?? 0) >= 9.8)
                    ? 'masterpiece-glow'
                    : (entry.score ?? 0) >= 8.5
                      ? 'kh-score-high'
                      : (entry.score ?? 0) >= 6.5
                        ? 'kh-score-mid'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-score)] text-[var(--text-primary)]';

                return (
                  <div key={entry.user.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <UserSignatureIcon
                          iconType={entry.user.iconType}
                          accentColor={entry.user.accentColor}
                          avatarUrl={entry.user.avatarUrl}
                          displayName={entry.user.displayName}
                          size={22}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              style={
                                entry.user.nameColor
                                  ? { color: entry.user.nameColor }
                                  : undefined
                              }
                              className="truncate text-sm font-bold text-[var(--text-primary)]"
                            >
                              {entry.user.displayName}
                            </span>
                            {isMe && (
                              <span className="text-[11px] text-[var(--text-faint)]">· вы</span>
                            )}
                          </div>
                          {entry.ratedPartsLabel && (
                            <p className="font-mono-num text-[11px] text-[var(--text-muted)]">
                              Оценено частей: {entry.ratedPartsLabel}
                            </p>
                          )}
                        </div>
                      </div>

                      {entry.score !== null ? (
                        <span
                          className={`inline-flex min-w-[42px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 py-0.5 font-mono-num text-xs font-extrabold ${scoreClass}`}
                        >
                          {entry.isExactScore ? entry.score : entry.score.toFixed(1)}
                          {entry.hasEleven && <Flame className="h-3 w-3" />}
                        </span>
                      ) : (
                        <span className="font-mono-num text-xs text-[var(--text-faint)]">
                          без балла
                        </span>
                      )}
                    </div>

                    {entry.singleComment && (
                      <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {entry.singleComment}
                      </p>
                    )}

                    {entry.partComments.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {entry.partComments.map((pc, idx) => (
                          <div
                            key={`${pc.partTitle}-${idx}`}
                            className="rounded-xl bg-[var(--bg-subtle)] px-3 py-2"
                          >
                            <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                              <span className="truncate font-semibold text-[var(--text-secondary)]">
                                {pc.partTitle}
                              </span>
                              {pc.score !== null && (
                                <span className="shrink-0 font-mono-num font-bold text-[var(--accent-text)]">
                                  {pc.score}/11
                                </span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[var(--text-secondary)]">
                              {pc.comment}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-5 text-center text-xs text-[var(--text-muted)]">
              Пока никто из клуба не поставил оценку и не оставил комментарий.
            </div>
          )}

          {unratedUsers.length > 0 && (
            <div className="border-t border-[var(--border-divider)] pt-3">
              <p className="text-[11px] text-[var(--text-faint)]">Ещё не оценили</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {unratedUsers.map((u) => (
                  <span
                    key={u.id}
                    className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]"
                  >
                    <UserSignatureIcon
                      iconType={u.iconType}
                      accentColor={u.accentColor}
                      avatarUrl={u.avatarUrl}
                      displayName={u.displayName}
                      size={16}
                    />
                    <span style={u.nameColor ? { color: u.nameColor } : undefined}>
                      {u.displayName}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Saga Parts Breakdown */}
          {item.isGroup && item.parts.length > 0 && (
            <div className="border-t border-[var(--border-divider)] pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Части саги
              </div>
              <div className="space-y-1.5">
                {item.parts.map((part) => (
                  <div
                    key={part.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex min-w-0 items-baseline gap-1.5">
                      <span className="font-mono-num text-[11px] text-[var(--text-faint)]">
                        {part.partOrder ?? '•'}.
                      </span>
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {part.title}
                      </span>
                      {part.releaseYear && (
                        <span className="shrink-0 font-mono-num text-[11px] text-[var(--text-faint)]">
                          {part.releaseYear}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono-num font-bold text-[var(--text-secondary)]">
                      {part.averageScore !== null ? part.averageScore.toFixed(1) : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>,
    document.body,
  );
}
