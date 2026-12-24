import { useCallback, useEffect, useRef, useState } from 'react';

interface UseDisplayModeOptions {
  /** When true, pressing Escape is handled by a higher-priority overlay (e.g. SettingsDrawer). */
  suspendEscape?: boolean;
}

export function useDisplayMode({ suspendEscape = false }: UseDisplayModeOptions = {}) {
  const [isDisplayMode, setIsDisplayMode] = useState(false);
  const cursorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showCursor = useCallback(() => {
    document.body.classList.remove('cursor-hidden');
  }, []);

  const exitDisplayMode = useCallback(() => {
    setIsDisplayMode(false);
    document.body.classList.remove('display-mode');
    showCursor();
    if (cursorTimeoutRef.current) {
      clearTimeout(cursorTimeoutRef.current);
      cursorTimeoutRef.current = null;
    }
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, [showCursor]);

  const enterDisplayMode = useCallback(() => {
    setIsDisplayMode(true);
    document.body.classList.add('display-mode');
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);

  const toggleDisplayMode = useCallback(() => {
    setIsDisplayMode((prev) => {
      if (prev) {
        document.body.classList.remove('display-mode');
        showCursor();
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
        return false;
      }
      document.body.classList.add('display-mode');
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      return true;
    });
  }, [showCursor]);

  useEffect(() => {
    if (!isDisplayMode) return;

    const resetCursorTimeout = () => {
      showCursor();
      if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
      cursorTimeoutRef.current = setTimeout(() => {
        document.body.classList.add('cursor-hidden');
      }, 3000);
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        exitDisplayMode();
      }
    };

    const onKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !suspendEscape) {
        e.preventDefault();
        exitDisplayMode();
      }
    };

    resetCursorTimeout();
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('mousemove', resetCursorTimeout);

    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('keydown', onKeydown);
      document.removeEventListener('mousemove', resetCursorTimeout);
      if (cursorTimeoutRef.current) {
        clearTimeout(cursorTimeoutRef.current);
        cursorTimeoutRef.current = null;
      }
    };
  }, [isDisplayMode, suspendEscape, exitDisplayMode, showCursor]);

  useEffect(() => {
    return () => {
      document.body.classList.remove('display-mode', 'cursor-hidden');
    };
  }, []);

  return { enterDisplayMode, exitDisplayMode, toggleDisplayMode, isDisplayMode };
}
