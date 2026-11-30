import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PosterTheme } from '../types/media';

interface PosterArtworkProps {
  title: string;
  posterUrl: string | null;
  theme: PosterTheme;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'fill';
  enableHoverPreview?: boolean;
}

const PREVIEW_WIDTH = 224;
const PREVIEW_HEIGHT = 332;
const VIEWPORT_MARGIN = 16;

const THEME_STYLES: Record<
  PosterTheme,
  { bg: string; ring: string; accent: string; accentSoft: string; motif: 'orbit' | 'prism' | 'grid' | 'diamond' | 'crest' }
> = {
  space: {
    bg: 'from-[#162238] via-[#101827] to-[#090d16]',
    ring: 'border-amber-400/25',
    accent: '#F59E0B',
    accentSoft: '#38BDF8',
    motif: 'orbit',
  },
  amber: {
    bg: 'from-[#3a2012] via-[#21140d] to-[#0e0b0a]',
    ring: 'border-orange-400/30',
    accent: '#FB923C',
    accentSoft: '#FCD34D',
    motif: 'crest',
  },
  matrix: {
    bg: 'from-[#0d291c] via-[#0b1b15] to-[#080f0d]',
    ring: 'border-emerald-400/30',
    accent: '#34D399',
    accentSoft: '#10B981',
    motif: 'grid',
  },
  crimson: {
    bg: 'from-[#3b1814] via-[#231011] to-[#110a0c]',
    ring: 'border-rose-400/30',
    accent: '#F97316',
    accentSoft: '#FB7185',
    motif: 'diamond',
  },
  violet: {
    bg: 'from-[#281b44] via-[#18122b] to-[#0c0a17]',
    ring: 'border-violet-400/30',
    accent: '#A78BFA',
    accentSoft: '#60A5FA',
    motif: 'prism',
  },
  ocean: {
    bg: 'from-[#122a3a] via-[#0e1c28] to-[#091018]',
    ring: 'border-cyan-400/30',
    accent: '#38BDF8',
    accentSoft: '#2DD4BF',
    motif: 'prism',
  },
  noir: {
    bg: 'from-[#232934] via-[#151921] to-[#0a0d12]',
    ring: 'border-slate-400/25',
    accent: '#94A3B8',
    accentSoft: '#E2E8F0',
    motif: 'diamond',
  },
  emerald: {
    bg: 'from-[#112e26] via-[#0d1f1c] to-[#091210]',
    ring: 'border-teal-400/30',
    accent: '#2DD4BF',
    accentSoft: '#34D399',
    motif: 'orbit',
  },
};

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

function VectorPoster({
  title,
  theme,
  compact,
}: {
  title: string;
  theme: PosterTheme;
  compact: boolean;
}) {
  const style = THEME_STYLES[theme] ?? THEME_STYLES.space;
  const shortLabel = title.length > 18 ? `${title.slice(0, 17)}…` : title;

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden bg-gradient-to-b ${style.bg} border ${style.ring}`}
    >
      <div className="relative flex flex-1 items-center justify-center p-1.5">
        <svg viewBox="0 0 64 64" className="h-full w-full max-h-[68%]" aria-hidden="true">
          {style.motif === 'orbit' && (
            <>
              <circle cx="32" cy="32" r="20" stroke={style.accent} strokeWidth="2.5" fill="none" opacity="0.85" />
              <circle cx="32" cy="32" r="7" fill={style.accent} />
              <circle cx="48" cy="19" r="2.2" fill={style.accentSoft} />
            </>
          )}
          {style.motif === 'prism' && (
            <>
              <polygon
                points="32,12 52,48 12,48"
                stroke={style.accent}
                strokeWidth="2.5"
                fill="none"
              />
              <line x1="19" y1="36" x2="45" y2="36" stroke={style.accentSoft} strokeWidth="1.8" opacity="0.8" />
            </>
          )}
          {style.motif === 'grid' && (
            <>
              <g stroke={style.accent} strokeWidth="2" strokeLinecap="round" opacity="0.85">
                <line x1="18" y1="14" x2="18" y2="48" strokeDasharray="4 4" />
                <line x1="27" y1="18" x2="27" y2="52" strokeDasharray="6 3" />
                <line x1="36" y1="12" x2="36" y2="46" strokeDasharray="3 5" />
                <line x1="45" y1="20" x2="45" y2="50" strokeDasharray="5 4" />
              </g>
            </>
          )}
          {style.motif === 'diamond' && (
            <>
              <rect
                x="18"
                y="18"
                width="28"
                height="28"
                rx="4"
                transform="rotate(45 32 32)"
                stroke={style.accent}
                strokeWidth="2.4"
                fill="none"
              />
              <circle cx="32" cy="32" r="5" fill={style.accentSoft} />
            </>
          )}
          {style.motif === 'crest' && (
            <>
              <circle cx="32" cy="27" r="11" fill={style.accent} opacity="0.85" />
              <path
                d="M12 50C17 40 25 38 32 38C39 38 47 40 52 50"
                stroke={style.accentSoft}
                strokeWidth="2.5"
                fill="none"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      </div>
      <div className="bg-black/55 px-1 py-1 text-center border-t border-white/5">
        <p
          className={`truncate font-semibold tracking-tight text-slate-200 ${
            compact ? 'text-[7px] leading-tight' : 'text-[10px] leading-tight uppercase tracking-wider'
          }`}
        >
          {shortLabel || 'КИНОХАБ'}
        </p>
      </div>
    </div>
  );
}

export function PosterArtwork({
  title,
  posterUrl,
  theme,
  size = 'sm',
  enableHoverPreview = false,
}: PosterArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [previewPos, setPreviewPos] = useState<{ left: number; top: number } | null>(null);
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
    if (!enableHoverPreview) return;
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
          enableHoverPreview ? 'group-hover/poster:scale-105' : ''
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
          <VectorPoster title={title} theme={theme} compact={compact} />
        )}
      </div>

      {enableHoverPreview &&
        previewPos &&
        createPortal(
          <div
            style={{
              left: `${previewPos.left}px`,
              top: `${previewPos.top}px`,
              width: `${PREVIEW_WIDTH}px`,
              height: `${PREVIEW_HEIGHT}px`,
            }}
            className="pointer-events-none fixed z-[110] overflow-hidden rounded-xl border border-white/20 bg-[#0e131c] shadow-2xl shadow-black/90"
          >
            {showImage ? (
              <img
                src={posterUrl}
                alt={`Увеличенный постер ${title}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <VectorPoster title={title} theme={theme} compact={false} />
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
