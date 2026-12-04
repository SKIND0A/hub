import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Flame, MessageSquareText, RotateCcw } from 'lucide-react';

export interface AnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ScorePopoverProps {
  currentScore: number | null;
  currentComment: string | null;
  userName: string;
  userNameColor?: string | null;
  anchorRect: AnchorRect;
  onSave: (score: number | null, comment: string | null, closeAfter?: boolean) => void;
  onClose: () => void;
}

const POPOVER_WIDTH = 264;
const VIEWPORT_PADDING = 12;

export function ScorePopover({
  currentScore,
  currentComment,
  userName,
  userNameColor,
  anchorRect,
  onSave,
  onClose,
}: ScorePopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [draftScore, setDraftScore] = useState<number | null>(currentScore);
  const [draftComment, setDraftComment] = useState<string>(currentComment ?? '');
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: anchorRect.left + anchorRect.width / 2 - POPOVER_WIDTH / 2,
    top: anchorRect.top + anchorRect.height / 2 - 150,
  });

  useLayoutEffect(() => {
    const el = ref.current;
    const width = el?.offsetWidth || POPOVER_WIDTH;
    const height = el?.offsetHeight || 310;

    // Position centered directly OVER the clicked score button, clamped inside viewport
    const desiredLeft = anchorRect.left + anchorRect.width / 2 - width / 2;
    const desiredTop = anchorRect.top + anchorRect.height / 2 - height / 2;

    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - width - VIEWPORT_PADDING);
    const maxTop = Math.max(VIEWPORT_PADDING, window.innerHeight - height - VIEWPORT_PADDING);

    setCoords({
      left: Math.min(Math.max(VIEWPORT_PADDING, desiredLeft), maxLeft),
      top: Math.min(Math.max(VIEWPORT_PADDING, desiredTop), maxTop),
    });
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
    // Save score immediately (preserving current comment draft) so user can either
    // click away right away OR add/edit a comment right below and hit Save.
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
      className="fixed z-[100] w-[264px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-popover)] p-3 backdrop-blur-md"
      role="dialog"
      aria-label={`Оценка и комментарий — ${userName}`}
    >
      <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span className="truncate font-medium">
          Оценка ·{' '}
          <span style={userNameColor ? { color: userNameColor } : undefined} className="font-semibold">
            {userName}
          </span>
        </span>
        {draftScore !== null && (
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {draftScore}/11
          </span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
          const active = draftScore === val;
          return (
            <button
              key={val}
              type="button"
              onClick={() => handlePickScore(val)}
              className={`h-8 rounded-lg font-mono-num text-xs font-semibold transition ${
                active
                  ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {val}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => handlePickScore(11)}
        className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 font-mono-num text-xs font-bold transition ${
          draftScore === 11
            ? 'masterpiece-glow ring-1 ring-amber-400/70'
            : 'masterpiece-glow hover:brightness-105'
        }`}
      >
        <Flame className="h-3.5 w-3.5" />
        11 — Шедевр
      </button>

      {/* Personal Comment Input */}
      <div className="mt-2.5 border-t border-[var(--border-divider)] pt-2.5">
        <label
          htmlFor="score-comment-input"
          className="mb-1 flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]"
        >
          <span className="inline-flex items-center gap-1">
            <MessageSquareText className="h-3 w-3 text-[var(--accent-text)]" />
            Комментарий
          </span>
          <span className="font-mono-num text-[10px] text-[var(--text-faint)]">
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
          className="kh-input w-full resize-none px-2.5 py-1.5 text-xs leading-snug"
        />
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        <button
          type="button"
          onClick={handleCommit}
          className="kh-btn-primary flex flex-1 items-center justify-center gap-1 py-1.5 text-xs font-bold"
        >
          <Check className="h-3.5 w-3.5" />
          {commentChanged ? 'Сохранить' : 'Готово'}
        </button>

        <button
          type="button"
          onClick={handleReset}
          title="Сбросить оценку и комментарий"
          className="kh-btn-secondary flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium"
        >
          <RotateCcw className="h-3 w-3" />
          Сброс
        </button>
      </div>
    </div>,
    document.body,
  );
}
