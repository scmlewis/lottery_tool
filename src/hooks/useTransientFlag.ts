import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Boolean that flips on for `durationMs` after `trigger()` is called, then resets.
 * Used for inline "Copied" feedback in place of blocking alert() dialogs.
 * The pending reset is cleared on unmount so it never touches an unmounted component.
 */
export function useTransientFlag(durationMs = 1800): [boolean, () => void] {
  const [active, setActive] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const trigger = useCallback(() => {
    setActive(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setActive(false);
    }, durationMs);
  }, [durationMs]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return [active, trigger];
}
