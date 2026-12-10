import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Film } from 'lucide-react';
import type { PosterTheme } from '../types/media';

interface PosterArtworkProps {
  title: string;
  posterUrl: string | null;
  theme?: PosterTheme;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'fill';
  enableHoverPreview?: boolean;
}

const PREVIEW_WIDTH = 224;
const PREVIEW_HEIGHT = 332;
const VIEWPORT_MARGIN = 16;

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg' | 'fill', string> = {
  xs: 'w-8 h-12 rounded-md',
  sm: 'w-10 h-[60px] rounded-md',
  md: 'w-14 h-20 rounded-lg',
  lg: 'w-[122px] h-[178px] rounded-xl',
  fill: 'w-full h-full rounded-none',
};

function isSafeImageUrl(url: string | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function EmptyPosterFrame({
  title,
  compact,
}: {
  title: string;
  compact: boolean;
}) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2 text-center">
      <Film
        className={`${compact ? 'h-3.5 w-3.5' : 'h-6 w-6'} text-[var(--text-faint)] opacity-70`}
        aria-hidden="true"
      />
      {!compact && title.trim() && (
        <span className="line-clamp-2 max-w-full px-1 text-[10px] font-medium leading-tight text-[var(--text-faint)]">
          {title}
        </span>
      )}
    </div>
  );
}

export function PosterArtwork({
  title,
  posterUrl,
  size = 'sm',
  enableHoverPreview = false,
}: PosterArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [previewPos, setPreviewPos] = useState<{ left: number; top: number } | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [posterUrl]);

  const showImage = isSafeImageUrl(posterUrl) && !imgFailed;
  const compact = size === 'xs' || size === 'sm';

  useEffect(() => {
    if (!previewPos) return;
    const hide = () => setPreviewPos(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, [previewPos]);

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!enableHoverPreview || !showImage) return;
    const rect = e.currentTarget.getBoundingClientRect();

    let left = rect.right + 14;
    if (left + PREVIEW_WIDTH + VIEWPORT_MARGIN > window.innerWidth) {
      left = Math.max(VIEWPORT_MARGIN, rect.left - PREVIEW_WIDTH - 14);
    }

    const desiredTop = rect.top + rect.height / 2 - PREVIEW_HEIGHT / 2;
    const maxTop = Math.max(VIEWPORT_MARGIN, window.innerHeight - PREVIEW_HEIGHT - VIEWPORT_MARGIN);
    const top = Math.min(Math.max(VIEWPORT_MARGIN, desiredTop), maxTop);

    setPreviewPos({ left, top });
  };

  return (
    <div
      className={`group/poster relative shrink-0 ${SIZE_CLASSES[size]}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setPreviewPos(null)}
    >
      <div
        className={`h-full w-full overflow-hidden rounded-[inherit] transition-transform duration-200 ${
          enableHoverPreview && showImage ? 'group-hover/poster:scale-105' : ''
        }`}
      >
        {showImage ? (
          <img
            src={posterUrl}
            alt={`Постер ${title}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <EmptyPosterFrame title={title} compact={compact} />
        )}
      </div>

      {enableHoverPreview &&
        showImage &&
        previewPos &&
        createPortal(
          <div
            style={{
              left: `${previewPos.left}px`,
              top: `${previewPos.top}px`,
              width: `${PREVIEW_WIDTH}px`,
              height: `${PREVIEW_HEIGHT}px`,
            }}
            className="pointer-events-none fixed z-[110] overflow-hidden rounded-xl border border-white/20 bg-[var(--bg-popover)] shadow-2xl shadow-black/90"
          >
            <img
              src={posterUrl}
              alt={`Увеличенный постер ${title}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
