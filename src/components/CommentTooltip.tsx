import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, MessageSquareText } from 'lucide-react';
import type { PublicUser } from '../types/media';
import type { AnchorRect } from './ScorePopover';
import { UserSignatureIcon } from './UserBadge';

export interface CommentTooltipEntry {
  label?: string;
  score: number | null;
  comment: string;
}

interface CommentTooltipProps {
  user: PublicUser;
  anchorRect: AnchorRect;
  entries: CommentTooltipEntry[];
}

const VIEWPORT_PADDING = 12;
const GAP = 10;

export function CommentTooltip({ user, anchorRect, entries }: CommentTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: anchorRect.left,
    top: anchorRect.top,
    ready: false,
  });

  useLayoutEffect(() => {
    const el = ref.current;
    const width = el?.offsetWidth || 268;
    const height = el?.offsetHeight || 90;

    const desiredLeft = anchorRect.left + anchorRect.width / 2 - width / 2;
    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - width - VIEWPORT_PADDING);
    const left = Math.min(Math.max(VIEWPORT_PADDING, desiredLeft), maxLeft);

    // Prefer above the score button; flip below if not enough space at top
    const aboveTop = anchorRect.top - height - GAP;
    const belowTop = anchorRect.top + anchorRect.height + GAP;
    const maxTop = Math.max(VIEWPORT_PADDING, window.innerHeight - height - VIEWPORT_PADDING);
    const top = aboveTop >= VIEWPORT_PADDING ? aboveTop : Math.min(belowTop, maxTop);

    setCoords({ left, top, ready: true });
  }, [anchorRect, entries]);

  if (entries.length === 0) return null;

  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      style={{
        left: `${coords.left}px`,
        top: `${coords.top}px`,
        boxShadow: 'var(--popover-shadow)',
        opacity: coords.ready ? 1 : 0,
      }}
      className="pointer-events-none fixed z-[105] w-[268px] max-w-[calc(100vw-24px)] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-popover)] p-3 backdrop-blur-md transition-opacity duration-100"
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <UserSignatureIcon
            iconType={user.iconType}
            accentColor={user.accentColor}
            avatarUrl={user.avatarUrl}
            displayName={user.displayName}
            size={18}
          />
          <span
            className="truncate text-xs font-bold text-[var(--text-primary)]"
            style={user.nameColor ? { color: user.nameColor } : undefined}
          >
            {user.displayName}
          </span>
        </div>
        {entries.length === 1 && entries[0].score !== null ? (
          <span
            className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono-num text-[11px] font-bold ${
              entries[0].score === 11
                ? 'masterpiece-glow'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-score)] text-[var(--text-primary)]'
            }`}
          >
            {entries[0].score}/11
            {entries[0].score === 11 && <Flame className="h-3 w-3" />}
          </span>
        ) : (
          <MessageSquareText className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
        )}
      </div>

      <div className="space-y-2">
        {entries.map((entry, idx) => (
          <div key={idx} className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {entry.label && (
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--text-primary)]">
                <span className="truncate">{entry.label}</span>
                {entry.score !== null && (
                  <span className="shrink-0 font-mono-num text-[var(--accent-text)]">
                    {entry.score}
                  </span>
                )}
              </div>
            )}
            <p className="whitespace-pre-wrap break-words text-[var(--text-primary)]">
              {entry.comment}
            </p>
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}
