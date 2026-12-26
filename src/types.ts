export type AppMode = 'dashboard' | 'wheel' | 'number' | 'group';

export type AppMood = 'noir' | 'festive' | 'daylight';

export type WheelTheme = 'obsidian' | 'carnival' | 'contrast';

export interface Contestant {
  id: string;
  name: string;
  weight?: number;
  /** Temporarily excluded (e.g. absent student) without deleting from roster. */
  absent?: boolean;
  /** Marked eliminated in the current round when removeWinnerAfterDraw is enabled. */
  eliminated?: boolean;
}

export interface PrizeItem {
  id: string;
  title: string;
  quantity: number;
  awardedCount: number;
}

export interface SavedRoster {
  id: string;
  name: string;
  members: string[];
  updatedAt: number;
}

export interface GroupAssignment {
  id: string;
  name: string;
  members: string[];
  color: string;
  /** Member names pinned to this group so re-shuffles keep them locked in place. */
  pinnedMembers?: string[];
}

export interface PairRule {
  id: string;
  a: string;
  b: string;
  type: 'apart' | 'together';
}

export interface WinnerHistoryEntry {
  id: string;
  name: string;
  timestamp: number;
  prize?: string;
  receiptDigest?: string;
}

export interface NumberBatchEntry {
  id: string;
  batchNumber: number;
  timestamp: number;
  numbers: number[];
  bonusNumber?: number;
  min: number;
  max: number;
}

export type ActivityType = 'wheel' | 'number' | 'group';

export interface ActivityEntry {
  id: string;
  title: string;
  subtitle: string;
  type: ActivityType;
  timestamp: number;
}

export interface Settings {
  removeWinnerAfterDraw: boolean;
  soundEnabled: boolean;
  confettiEnabled: boolean;
  autoAdvanceSeconds: number;
  wheelTheme: WheelTheme;
  mood: AppMood;
  eventTitle: string;
}

export interface GroupDraftState {
  registryText: string;
  groupNamesText: string;
  strategy: 'count' | 'size';
  strategyVal: number;
  rules: PairRule[];
}

export interface PersistedWorkspaceV2 {
  version: 2;
  settings: Settings;
  contestants: Contestant[];
  prizes: PrizeItem[];
  winnerHistory: WinnerHistoryEntry[];
  totalSpins: number;
  numberBatches: NumberBatchEntry[];
  drawnNumbers: number[];
  groups: GroupAssignment[];
  groupDraft: GroupDraftState;
  rosters: SavedRoster[];
  activities: ActivityEntry[];
}
