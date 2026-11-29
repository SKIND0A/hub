import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, RotateCcw } from 'lucide-react';

export interface AnchorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ScorePopoverProps {
  currentScore: number | null;
  userName: string;
  anchorRect: AnchorRect;
  onSelect: (score: number | null) => void;
  onClose: () => void;
}

const POPOVER_WIDTH = 236;
const VIEWPORT_PADDING = 12;

export function ScorePopover({
  currentScore,
  userName,
  anchorRect,
  onSelect,
  onClose,
}: ScorePopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: anchorRect.left + anchorRect.width / 2 - POPOVER_WIDTH / 2,
    top: anchorRect.top + anchorRect.height / 2 - 96,
  });

  useLayoutEffect(() => {
    const el = ref.current;
    const width = el?.offsetWidth || POPOVER_WIDTH;
    const height = el?.offsetHeight || 196;

    // Position centered directly OVER the clicked score button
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

  return createPortal(
    <div
      ref={ref}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      className="fixed z-[100] w-[236px] rounded-xl border border-white/15 bg-[#101622]/98 p-3 shadow-2xl shadow-black/85 backdrop-blur-md"
      role="dialog"
      aria-label={`Выбрать оценку для ${userName}`}
    >
      <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
        <span className="truncate font-medium">Оценка · {userName}</span>
        {currentScore !== null && (
          <span className="font-mono-num text-slate-200">{currentScore}/11</span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
          const active = currentScore === val;
          return (
            <button
              key={val}
              type="button"
              onClick={() => onSelect(val)}
              className={`h-8 rounded-lg font-mono-num text-xs font-semibold transition ${
                active
                  ? 'border border-cyan-300 bg-cyan-400/20 text-cyan-200'
                  : 'border border-white/10 bg-white/[0.03] text-slate-200 hover:border-cyan-400/50 hover:bg-white/[0.08]'
              }`}
            >
              {val}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onSelect(11)}
        className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 font-mono-num text-xs font-bold transition ${
          currentScore === 11
            ? 'masterpiece-glow text-amber-200 ring-1 ring-amber-300/70'
            : 'masterpiece-glow text-amber-300 hover:brightness-110'
        }`}
      >
        <Flame className="h-3.5 w-3.5 text-amber-400" />
        11 — Шедевр
      </button>

      <button
        type="button"
        onClick={() => onSelect(null)}
        className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/8 bg-white/[0.02] py-1.5 text-[11px] font-medium text-slate-400 transition hover:border-white/20 hover:text-slate-200"
      >
        <RotateCcw className="h-3 w-3" />
        Не смотрел (сбросить)
      </button>
    </div>,
    document.body,
  );
}
