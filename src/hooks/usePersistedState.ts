import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { safeParseJSON } from '../state';

/**
 * useState backed by localStorage. Reads once on mount and writes on every change.
 * Storage failures (quota, disabled storage) are ignored so the app keeps working.
 */
export function usePersistedState<T>(
  key: string,
  initialValue: T
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? initialValue : safeParseJSON(saved, initialValue);
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota and storage availability errors
    }
  }, [key, value]);

  return [value, setValue];
}
