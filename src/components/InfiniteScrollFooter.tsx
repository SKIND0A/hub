import { useEffect, useRef } from 'react';
import { ArrowUp, ChevronDown, Loader2 } from 'lucide-react';

interface InfiniteScrollFooterProps {
  visibleCount: number;
  totalItems: number;
  stepSize: number;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  onScrollTop: () => void;
}

export function InfiniteScrollFooter({
  visibleCount,
  totalItems,
  stepSize,
  isLoadingMore,
  onLoadMore,
  onScrollTop,
}: InfiniteScrollFooterProps) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const shown = Math.min(visibleCount, totalItems);
  const remaining = Math.max(0, totalItems - shown);
  const hasMore = remaining > 0;
  const nextBatch = Math.min(stepSize, remaining);
  const progressPct = totalItems > 0 ? Math.min(100, Math.round((shown / totalItems) * 100)) : 100;

  useEffect(() => {
    if (!hasMore || isLoadingMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onLoadMore();
        }
      },
      { rootMargin: '260px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, onLoadMore, visibleCount]);

  if (totalItems === 0) return null;

  return (
    <div ref={sentinelRef} className="kh-fade-up pt-1">
      {hasMore ? (
        <div className="glass-surface flex flex-col items-center gap-3 px-4 py-4 sm:flex-row sm:justify-between">
          <div className="flex w-full flex-col gap-1.5 sm:w-auto sm:min-w-[220px]">
            <div className="flex items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
              <span>
                Показано{' '}
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {shown}
                </span>{' '}
                из{' '}
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {totalItems}
                </span>
              </span>
              <span className="font-mono-num text-[11px] text-[var(--text-faint)]">
                {progressPct}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-all duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isLoadingMore}
            onClick={onLoadMore}
            className="kh-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition disabled:opacity-70"
          >
            {isLoadingMore ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-text)]" />
                <span>Подгружаем ещё {nextBatch}…</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>Показать ещё {nextBatch}</span>
              </>
            )}
          </button>
        </div>
      ) : totalItems > 20 ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-divider)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
          <span>
            Показаны все{' '}
            <span className="font-mono-num font-semibold text-[var(--text-primary)]">
              {totalItems}
            </span>{' '}
            позиций
          </span>
          <button
            type="button"
            onClick={onScrollTop}
            className="inline-flex items-center gap-1 font-semibold text-[var(--text-secondary)] transition hover:text-[var(--accent-text)]"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            Наверх
          </button>
        </div>
      ) : null}
    </div>
  );
}
