import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Flame, MessageSquareText, RotateCcw, X } from 'lucide-react';
import type { IconType, PosterTheme } from '../types/media';
import { PosterArtwork } from './PosterArtwork';
import { UserSignatureIcon } from './UserBadge';

export interface AnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
  right?: number;
  bottom?: number;
}

export interface ScorePopoverItemContext {
  title: string;
  releaseYear: number | null;
  posterUrl: string | null;
  posterTheme: PosterTheme;
}

interface ScorePopoverProps {
  currentScore: number | null;
  currentComment: string | null;
  userName: string;
  userNameColor?: string | null;
  userIconType?: IconType;
  userAccentColor?: string;
  userAvatarUrl?: string | null;
  itemContext?: ScorePopoverItemContext;
  anchorRect: AnchorRect;
  onSave: (score: number | null, comment: string | null, closeAfter?: boolean) => void;
  onClose: () => void;
}

const PANEL_WIDTH = 336;
const VIEWPORT_PADDING = 14;
const SIDE_GAP = 14;

function isSafeImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function getScoreButtonTone(val: number, active: boolean): string {
  if (active) {
    if (val >= 9) {
      return 'kh-score-high ring-2 ring-[var(--score-high-border)] scale-[1.03] shadow-sm';
    }
    if (val >= 7) {
      return 'kh-score-mid ring-2 ring-[var(--accent-border)] scale-[1.03] shadow-sm';
    }
    return 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] ring-2 ring-[var(--accent-border)] scale-[1.03]';
  }
  if (val >= 9) {
    return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--score-high-border)] hover:bg-[var(--score-high-bg)] hover:text-[var(--score-high-text)]';
  }
  if (val >= 7) {
    return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]';
  }
  return 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]';
}

function computePanelPosition(
  anchorRect: AnchorRect,
  width: number,
  height: number,
): { left: number; top: number; side: 'right' | 'left' } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const anchorRight = anchorRect.right ?? anchorRect.left + anchorRect.width;

  // On compact mobile screens, center cleanly inside the viewport
  if (vw < 640) {
    const clampedWidth = Math.min(width, vw - VIEWPORT_PADDING * 2);
    const left = Math.max(VIEWPORT_PADDING, Math.round((vw - clampedWidth) / 2));
    const maxTop = Math.max(VIEWPORT_PADDING, vh - height - VIEWPORT_PADDING);
    const desiredTop = Math.round((vh - height) / 2);
    return {
      left,
      top: Math.min(Math.max(VIEWPORT_PADDING, desiredTop), maxTop),
      side: 'right',
    };
  }

  let left: number;
  let side: 'right' | 'left' = 'right';

  // Prefer opening cleanly to the right side of the movie card / score cell
  if (anchorRight + SIDE_GAP + width + VIEWPORT_PADDING <= vw) {
    left = anchorRight + SIDE_GAP;
    side = 'right';
  } else if (anchorRect.left - SIDE_GAP - width >= VIEWPORT_PADDING) {
    left = anchorRect.left - SIDE_GAP - width;
    side = 'left';
  } else {
    left = Math.max(VIEWPORT_PADDING, vw - width - VIEWPORT_PADDING);
    side = 'right';
  }

  const maxLeft = Math.max(VIEWPORT_PADDING, vw - width - VIEWPORT_PADDING);
  left = Math.min(Math.max(VIEWPORT_PADDING, left), maxLeft);

  const anchorCenterY = anchorRect.top + anchorRect.height / 2;
  const desiredTop = anchorCenterY - height / 2;
  const maxTop = Math.max(VIEWPORT_PADDING, vh - height - VIEWPORT_PADDING);
  const top = Math.min(Math.max(VIEWPORT_PADDING, desiredTop), maxTop);

  return { left, top, side };
}

export function ScorePopover({
  currentScore,
  currentComment,
  userName,
  userNameColor,
  userIconType,
  userAccentColor,
  userAvatarUrl,
  itemContext,
  anchorRect,
  onSave,
  onClose,
}: ScorePopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [draftScore, setDraftScore] = useState<number | null>(currentScore);
  const [draftComment, setDraftComment] = useState<string>(currentComment ?? '');
  const [coords, setCoords] = useState<{ left: number; top: number; side: 'right' | 'left' }>(() =>
    computePanelPosition(anchorRect, PANEL_WIDTH, 410),
  );

  useLayoutEffect(() => {
    const el = ref.current;
    const width = el?.offsetWidth || PANEL_WIDTH;
    const height = el?.offsetHeight || 410;
    setCoords(computePanelPosition(anchorRect, width, height));
  }, [anchorRect]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleResize = () => onClose();

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleResize);
    };
  }, [onClose]);

  const normalizedDraftComment = draftComment.trim() || null;
  const commentChanged = normalizedDraftComment !== (currentComment?.trim() || null);

  const handlePickScore = (val: number) => {
    setDraftScore(val);
    onSave(val, normalizedDraftComment, false);
  };

  const handleCommit = () => {
    onSave(draftScore, normalizedDraftComment, true);
  };

  const handleReset = () => {
    setDraftScore(null);
    setDraftComment('');
    onSave(null, null, true);
  };

  return createPortal(
    <div
      ref={ref}
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
        boxShadow: 'var(--popover-shadow)',
      }}
      className={`fixed z-[100] w-[min(336px,calc(100vw-28px))] overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-popover)] backdrop-blur-xl ${
        coords.side === 'right' ? 'kh-score-slide-right' : 'kh-score-slide-left'
      }`}
      role="dialog"
      aria-label={`Оценка и комментарий — ${userName}`}
    >
      {/* Film & Reviewer Header (mirrors MediaPreviewCard aesthetic) */}
      <div className="relative overflow-hidden border-b border-[var(--border-divider)] px-4 pb-3 pt-3.5">
        {isSafeImageUrl(itemContext?.posterUrl) && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <img
              src={itemContext.posterUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-110 object-cover opacity-20 blur-xl"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, var(--bg-popover) 92%)',
              }}
            />
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно оценки"
          className="kh-btn-secondary absolute right-3 top-3 z-10 flex h-7 w-7 items-center justify-center rounded-lg"
        >
          <X className="h-3.5 w-3.5" />
        </button>

        <div className="relative flex items-center gap-3 pr-8">
          {itemContext && (
            <div className="aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-lg border border-[var(--border-strong)] shadow-md">
              <PosterArtwork
                title={itemContext.title}
                posterUrl={itemContext.posterUrl}
                theme={itemContext.posterTheme}
                size="fill"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            {itemContext && (
              <div className="flex items-baseline gap-1.5">
                <p className="truncate text-sm font-extrabold text-[var(--text-primary)]">
                  {itemContext.title}
                </p>
                {itemContext.releaseYear && (
                  <span className="shrink-0 font-mono-num text-[11px] text-[var(--text-muted)]">
                    {itemContext.releaseYear}
                  </span>
                )}
              </div>
            )}

            <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              {userIconType && userAccentColor && (
                <UserSignatureIcon
                  iconType={userIconType}
                  accentColor={userAccentColor}
                  avatarUrl={userAvatarUrl ?? null}
                  displayName={userName}
                  size={15}
                />
              )}
              <span
                style={userNameColor ? { color: userNameColor } : undefined}
                className="truncate font-semibold text-[var(--text-secondary)]"
              >
                {userName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-bold text-[var(--text-primary)]">
                {draftScore !== null ? `${draftScore}/11` : 'без оценки'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sculpted Score Selector & Comment Body */}
      <div className="space-y-3 p-4">
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
            const active = draftScore === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => handlePickScore(val)}
                className={`flex h-10 items-center justify-center rounded-xl font-mono-num text-sm font-bold transition active:scale-95 ${getScoreButtonTone(
                  val,
                  active,
                )}`}
              >
                {val}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handlePickScore(11)}
          className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl font-mono-num text-xs font-extrabold transition active:scale-[0.98] ${
            draftScore === 11
              ? 'masterpiece-glow ring-2 ring-amber-400/80'
              : 'masterpiece-glow hover:brightness-110'
          }`}
        >
          <Flame className="h-4 w-4" />
          <span>11 — Шедевр</span>
        </button>

        {/* Personal Comment Input */}
        <div className="border-t border-[var(--border-divider)] pt-3">
          <label
            htmlFor="score-comment-input"
            className="mb-1.5 flex items-center justify-between text-xs font-medium text-[var(--text-muted)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              Комментарий
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-faint)]">
              {draftComment.length}/500
            </span>
          </label>
          <textarea
            id="score-comment-input"
            rows={2}
            maxLength={500}
            value={draftComment}
            onChange={(e) => setDraftComment(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleCommit();
              }
            }}
            placeholder="Впечатления, заметка к оценке..."
            className="kh-input w-full resize-none px-3 py-2 text-xs leading-relaxed"
          />
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleCommit}
            className="kh-btn-primary flex h-9 flex-1 items-center justify-center gap-1.5 text-xs font-bold shadow-sm active:scale-[0.98]"
          >
            <Check className="h-4 w-4" />
            {commentChanged ? 'Сохранить' : 'Готово'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            title="Сбросить оценку и комментарий"
            className="kh-btn-secondary flex h-9 items-center justify-center gap-1.5 px-3 text-xs font-semibold active:scale-[0.98]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сброс
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
