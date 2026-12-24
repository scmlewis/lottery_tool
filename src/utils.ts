import { ActivityEntry, ActivityType } from './types';
import { generateId } from './lib/random';

export function createActivity(
  type: ActivityType,
  title: string,
  subtitle: string
): ActivityEntry {
  return {
    id: generateId('act'),
    title,
    subtitle,
    type,
    timestamp: Date.now(),
  };
}

/** Resolves true when the text reached the clipboard; false when the API is unavailable or denied. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
