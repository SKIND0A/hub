import { useCallback, useEffect, useRef, useState } from 'react';

const OPEN_DELAY_MS = 500;
const CLOSE_DELAY_MS = 220;
const UNMOUNT_DELAY_MS = 220;

export interface PreviewAnchor {
  mode: 'row' | 'card';
  rect: {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
  };
  pointerX: number;
}

function isDesktopHoverCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth >= 1024 &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

export function useDesktopHoverPreview() {
  const [renderedItemId, setRenderedItemId] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<PreviewAnchor | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const unmountTimerRef = useRef<number | null>(null);
  const pendingAnchorRef = useRef<PreviewAnchor | null>(null);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
  }, []);

  const hideNow = useCallback(() => {
    clearTimers();
    pendingAnchorRef.current = null;
    setIsVisible(false);
    unmountTimerRef.current = window.setTimeout(() => {
      setRenderedItemId(null);
      setAnchor(null);
      unmountTimerRef.current = null;
    }, UNMOUNT_DELAY_MS);
  }, [clearTimers]);

  const scheduleOpen = useCallback((itemId: string, nextAnchor: PreviewAnchor) => {
    if (!isDesktopHoverCapable()) return;

    pendingAnchorRef.current = nextAnchor;

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }

    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      const latestAnchor = pendingAnchorRef.current ?? nextAnchor;
      setRenderedItemId(itemId);
      setAnchor(latestAnchor);
      window.requestAnimationFrame(() => {
        setIsVisible(true);
      });
    }, OPEN_DELAY_MS);
  }, []);

  const updatePointerX = useCallback((clientX: number) => {
    if (pendingAnchorRef.current) {
      pendingAnchorRef.current = {
        ...pendingAnchorRef.current,
        pointerX: clientX,
      };
    }
  }, []);

  const scheduleClose = useCallback(() => {
    pendingAnchorRef.current = null;
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsVisible(false);
      unmountTimerRef.current = window.setTimeout(() => {
        setRenderedItemId(null);
        setAnchor(null);
        unmountTimerRef.current = null;
      }, UNMOUNT_DELAY_MS);
    }, CLOSE_DELAY_MS);
  }, []);

  const keepOpen = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (unmountTimerRef.current !== null) {
      window.clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }
    if (renderedItemId) {
      setIsVisible(true);
    }
  }, [renderedItemId]);

  useEffect(() => {
    const handleResize = () => {
      if (!isDesktopHoverCapable()) {
        clearTimers();
        pendingAnchorRef.current = null;
        setIsVisible(false);
        setRenderedItemId(null);
        setAnchor(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        hideNow();
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      clearTimers();
    };
  }, [clearTimers, hideNow]);

  return {
    renderedItemId,
    anchor,
    isVisible,
    scheduleOpen,
    updatePointerX,
    scheduleClose,
    keepOpen,
    hideNow,
  };
}
