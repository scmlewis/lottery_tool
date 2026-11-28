export type AppMode = 'dashboard' | 'wheel' | 'number' | 'group';

export interface Contestant {
  id: string;
  name: string;
}

export interface GroupAssignment {
  id: string;
  name: string;
  members: string[];
  color: string;
}

export interface WinnerHistoryEntry {
  id: string;
  name: string;
  timestamp: number;
}

export interface NumberBatchEntry {
  id: string;
  batchNumber: number;
  timestamp: number;
  numbers: number[];
  min: number;
  max: number;
}

export type ActivityType = 'wheel' | 'number' | 'group';

export interface ActivityEntry {
  id: string;
  title: string;
  subtitle: string;
  type: ActivityType;
  code: string;
  timestamp: number;
}

export interface Settings {
  removeWinnerAfterDraw: boolean;
  soundEnabled: boolean;
  confettiEnabled: boolean;
  autoAdvanceSeconds: number;
}

export interface AppState {
  displayMode: boolean;
}
