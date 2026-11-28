import { AppState, Settings } from './types';
import { STORAGE_KEYS } from './storageKeys';

export const defaultSettings: Settings = {
  removeWinnerAfterDraw: false,
  soundEnabled: true,
  confettiEnabled: true,
  autoAdvanceSeconds: 0,
};

function loadSettings(): Settings {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.settings);
    if (saved) {
      return { ...defaultSettings, ...JSON.parse(saved) };
    }
  } catch {
    // ignore
  }
  return { ...defaultSettings };
}

function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export const state: AppState = {
  displayMode: false,
};

export function safeParseJSON<T>(json: string | null, fallback: T): T {
  try {
    return json ? JSON.parse(json) : fallback;
  } catch {
    return fallback;
  }
}

export { loadSettings, saveSettings };
