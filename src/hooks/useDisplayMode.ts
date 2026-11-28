import { useCallback, useEffect, useRef, useState } from 'react';
import { state } from '../state';

export function useDisplayMode() {
  const [isDisplayMode, setIsDisplayMode] = useState(false);

  const enterDisplayMode = useCallback(() => {
    state.displayMode = true;
    setIsDisplayMode(true);
    document.body.classList.add('display-mode');

    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('keydown', onDisplayKeydown);
    document.addEventListener('mousemove', resetCursorTimeout);
    resetCursorTimeout();
  }, []);

  const exitDisplayMode = useCallback(() => {
    state.displayMode = false;
    setIsDisplayMode(false);
    document.body.classList.remove('display-mode');
    showCursor();

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }

    document.removeEventListener('fullscreenchange', onFullscreenChange);
    document.removeEventListener('keydown', onDisplayKeydown);
    document.removeEventListener('mousemove', resetCursorTimeout);
  }, []);

  const toggleDisplayMode = useCallback(() => {
    if (state.displayMode) {
      exitDisplayMode();
    } else {
      enterDisplayMode();
    }
  }, [enterDisplayMode, exitDisplayMode]);

  const onFullscreenChange = useCallback(() => {
    if (!document.fullscreenElement && state.displayMode) {
      exitDisplayMode();
    }
  }, [exitDisplayMode]);

  const onDisplayKeydown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && state.displayMode) {
      e.preventDefault();
      exitDisplayMode();
    }
  }, [exitDisplayMode]);

  const cursorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetCursorTimeout = useCallback(() => {
    showCursor();
    if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
    if (state.displayMode) {
      cursorTimeoutRef.current = setTimeout(() => {
        if (state.displayMode) document.body.classList.add('cursor-hidden');
      }, 3000);
    }
  }, []);

  const showCursor = useCallback(() => {
    document.body.classList.remove('cursor-hidden');
  }, []);

  useEffect(() => {
    return () => {
      if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
    };
  }, []);

  return { enterDisplayMode, exitDisplayMode, toggleDisplayMode, isDisplayMode };
}
