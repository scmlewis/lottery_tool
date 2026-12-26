import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import {
  ActivityEntry,
  Contestant,
  GroupAssignment,
  GroupDraftState,
  NumberBatchEntry,
  PersistedWorkspaceV2,
  PrizeItem,
  SavedRoster,
  Settings,
  WinnerHistoryEntry,
} from '../types';
import { STORAGE_KEYS } from '../storageKeys';
import { generateId } from '../lib/random';
import { SharedSetupPayload } from '../lib/shareLink';

export const defaultSettings: Settings = {
  removeWinnerAfterDraw: false,
  soundEnabled: true,
  confettiEnabled: true,
  autoAdvanceSeconds: 0,
  wheelTheme: 'obsidian',
  mood: 'noir',
  eventTitle: '',
};

export const defaultGroupDraft: GroupDraftState = {
  registryText: '',
  groupNamesText: '',
  strategy: 'count',
  strategyVal: 4,
  rules: [],
};

export function createEmptyWorkspace(): PersistedWorkspaceV2 {
  return {
    version: 2,
    settings: { ...defaultSettings },
    contestants: [],
    prizes: [],
    winnerHistory: [],
    totalSpins: 0,
    numberBatches: [],
    drawnNumbers: [],
    groups: [],
    groupDraft: { ...defaultGroupDraft, rules: [] },
    rosters: [],
    activities: [],
  };
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function sanitizeWorkspace(input: unknown): PersistedWorkspaceV2 {
  const base = createEmptyWorkspace();
  if (!input || typeof input !== 'object') return base;
  const obj = input as Partial<PersistedWorkspaceV2>;

  const rawSettings: Partial<Settings> =
    obj.settings && typeof obj.settings === 'object' ? obj.settings : {};
  const settings: Settings = {
    removeWinnerAfterDraw: Boolean(rawSettings.removeWinnerAfterDraw ?? defaultSettings.removeWinnerAfterDraw),
    soundEnabled: Boolean(rawSettings.soundEnabled ?? defaultSettings.soundEnabled),
    confettiEnabled: Boolean(rawSettings.confettiEnabled ?? defaultSettings.confettiEnabled),
    autoAdvanceSeconds:
      typeof rawSettings.autoAdvanceSeconds === 'number' &&
      Number.isFinite(rawSettings.autoAdvanceSeconds)
        ? Math.max(0, Math.min(30, Math.floor(rawSettings.autoAdvanceSeconds)))
        : defaultSettings.autoAdvanceSeconds,
    wheelTheme:
      rawSettings.wheelTheme === 'carnival' || rawSettings.wheelTheme === 'contrast'
        ? rawSettings.wheelTheme
        : 'obsidian',
    mood:
      rawSettings.mood === 'festive' || rawSettings.mood === 'daylight'
        ? rawSettings.mood
        : 'noir',
    eventTitle: typeof rawSettings.eventTitle === 'string' ? rawSettings.eventTitle.slice(0, 80) : '',
  };

  const contestants: Contestant[] = Array.isArray(obj.contestants)
    ? obj.contestants
        .filter((c): c is Contestant => Boolean(c && typeof c.name === 'string' && c.name.trim()))
        .map((c) => ({
          id: typeof c.id === 'string' && c.id ? c.id : generateId('item'),
          name: c.name.trim(),
          weight:
            typeof c.weight === 'number' && Number.isFinite(c.weight)
              ? Math.max(1, Math.min(100, Math.floor(c.weight)))
              : 1,
          absent: Boolean(c.absent),
          eliminated: Boolean(c.eliminated),
        }))
    : [];

  const prizes: PrizeItem[] = Array.isArray(obj.prizes)
    ? obj.prizes
        .filter((p): p is PrizeItem => Boolean(p && typeof p.title === 'string' && p.title.trim()))
        .map((p) => ({
          id: typeof p.id === 'string' && p.id ? p.id : generateId('prize'),
          title: p.title.trim(),
          quantity:
            typeof p.quantity === 'number' && Number.isFinite(p.quantity)
              ? Math.max(1, Math.min(99, Math.floor(p.quantity)))
              : 1,
          awardedCount:
            typeof p.awardedCount === 'number' && Number.isFinite(p.awardedCount)
              ? Math.max(0, Math.floor(p.awardedCount))
              : 0,
        }))
    : [];

  const winnerHistory: WinnerHistoryEntry[] = Array.isArray(obj.winnerHistory)
    ? obj.winnerHistory
        .filter((w): w is WinnerHistoryEntry => Boolean(w && typeof w.name === 'string'))
        .map((w) => ({
          id: typeof w.id === 'string' && w.id ? w.id : generateId('win'),
          name: w.name,
          timestamp: typeof w.timestamp === 'number' ? w.timestamp : Date.now(),
          ...(typeof w.prize === 'string' && w.prize ? { prize: w.prize } : {}),
          ...(typeof w.receiptDigest === 'string' && w.receiptDigest
            ? { receiptDigest: w.receiptDigest }
            : {}),
        }))
    : [];

  const numberBatches: NumberBatchEntry[] = Array.isArray(obj.numberBatches)
    ? obj.numberBatches.filter(
        (b): b is NumberBatchEntry =>
          Boolean(b && Array.isArray(b.numbers) && typeof b.batchNumber === 'number')
      )
    : [];

  const drawnNumbers: number[] = Array.isArray(obj.drawnNumbers)
    ? obj.drawnNumbers.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : [];

  const groups: GroupAssignment[] = Array.isArray(obj.groups)
    ? obj.groups.filter(
        (g): g is GroupAssignment =>
          Boolean(g && typeof g.name === 'string' && Array.isArray(g.members))
      )
    : [];

  const rawDraft: Partial<GroupDraftState> =
    obj.groupDraft && typeof obj.groupDraft === 'object' ? obj.groupDraft : {};
  const groupDraft: GroupDraftState = {
    registryText: typeof rawDraft.registryText === 'string' ? rawDraft.registryText : '',
    groupNamesText: typeof rawDraft.groupNamesText === 'string' ? rawDraft.groupNamesText : '',
    strategy: rawDraft.strategy === 'size' ? 'size' : 'count',
    strategyVal:
      typeof rawDraft.strategyVal === 'number' && Number.isFinite(rawDraft.strategyVal)
        ? Math.max(2, Math.min(100, Math.floor(rawDraft.strategyVal)))
        : 4,
    rules: Array.isArray(rawDraft.rules) ? rawDraft.rules : [],
  };

  const rosters: SavedRoster[] = Array.isArray(obj.rosters)
    ? obj.rosters.filter(
        (r): r is SavedRoster =>
          Boolean(r && typeof r.name === 'string' && Array.isArray(r.members))
      )
    : [];

  const activities: ActivityEntry[] = Array.isArray(obj.activities)
    ? obj.activities
        .filter((a): a is ActivityEntry => Boolean(a && typeof a.title === 'string'))
        .slice(0, 50)
        .map((a) => ({
          id: typeof a.id === 'string' && a.id ? a.id : generateId('act'),
          title: a.title,
          subtitle: typeof a.subtitle === 'string' ? a.subtitle : '',
          type: a.type === 'number' || a.type === 'group' ? a.type : 'wheel',
          timestamp: typeof a.timestamp === 'number' ? a.timestamp : Date.now(),
        }))
    : [];

  const totalSpins =
    typeof obj.totalSpins === 'number' && Number.isFinite(obj.totalSpins) && obj.totalSpins >= 0
      ? Math.floor(obj.totalSpins)
      : 0;

  return {
    version: 2,
    settings,
    contestants,
    prizes,
    winnerHistory,
    totalSpins,
    numberBatches,
    drawnNumbers,
    groups,
    groupDraft,
    rosters,
    activities,
  };
}

export function loadWorkspace(): PersistedWorkspaceV2 {
  try {
    const v2Raw = localStorage.getItem(STORAGE_KEYS.workspaceV2);
    if (v2Raw) {
      return sanitizeWorkspace(JSON.parse(v2Raw));
    }

    // One-time migration from legacy v1 keys
    const legacySettings = safeParse<Partial<Settings>>(
      localStorage.getItem(STORAGE_KEYS.settings),
      {}
    );
    const legacyContestants = safeParse<Contestant[]>(
      localStorage.getItem(STORAGE_KEYS.contestants),
      []
    );
    const legacyWinners = safeParse<WinnerHistoryEntry[]>(
      localStorage.getItem(STORAGE_KEYS.winnerHistory),
      []
    );
    const legacyBatches = safeParse<NumberBatchEntry[]>(
      localStorage.getItem(STORAGE_KEYS.numberBatches),
      []
    );
    const legacyActivities = safeParse<ActivityEntry[]>(
      localStorage.getItem(STORAGE_KEYS.activities),
      []
    );
    const legacyDrawn = safeParse<number[]>(
      localStorage.getItem(STORAGE_KEYS.drawnNumbers),
      []
    );
    const legacyGroups = safeParse<GroupAssignment[]>(
      localStorage.getItem(STORAGE_KEYS.groups),
      []
    );
    const legacySpinsRaw = localStorage.getItem(STORAGE_KEYS.totalSpins);
    const legacySpins = legacySpinsRaw ? parseInt(legacySpinsRaw, 10) : 0;

    return sanitizeWorkspace({
      version: 2,
      settings: legacySettings,
      contestants: legacyContestants,
      winnerHistory: legacyWinners,
      totalSpins: Number.isFinite(legacySpins) ? legacySpins : 0,
      numberBatches: legacyBatches,
      drawnNumbers: legacyDrawn,
      groups: legacyGroups,
      activities: legacyActivities,
    });
  } catch {
    return createEmptyWorkspace();
  }
}

export type WorkspaceAction =
  | { type: 'UPDATE_SETTINGS'; settings: Settings }
  | { type: 'ADD_CONTESTANT'; name: string; weight?: number }
  | { type: 'ADD_CONTESTANTS'; entries: Array<{ name: string; weight?: number }> }
  | { type: 'UPDATE_CONTESTANT_WEIGHT'; id: string; weight: number }
  | { type: 'TOGGLE_CONTESTANT_ABSENT'; id: string }
  | { type: 'RESTORE_ELIMINATED' }
  | { type: 'DELETE_CONTESTANT'; id: string }
  | { type: 'CLEAR_CONTESTANTS' }
  | { type: 'REPLACE_CONTESTANTS'; names: string[] }
  | { type: 'ADD_PRIZE'; title: string; quantity?: number }
  | { type: 'DELETE_PRIZE'; id: string }
  | { type: 'RESET_PRIZE_PROGRESS' }
  | { type: 'CLEAR_PRIZES' }
  | {
      type: 'RECORD_WHEEL_WIN';
      winnerId: string;
      winnerName: string;
      removeAfterDraw: boolean;
      prizeId?: string;
      prizeTitle?: string;
      receiptDigest?: string;
      activity: ActivityEntry;
    }
  | { type: 'CLEAR_WINNER_HISTORY' }
  | { type: 'ADD_NUMBER_BATCH'; batch: NumberBatchEntry }
  | { type: 'DELETE_NUMBER_BATCH'; id: string }
  | { type: 'CLEAR_NUMBER_HISTORY' }
  | { type: 'ADD_DRAWN_NUMBERS'; numbers: number[] }
  | { type: 'CLEAR_DRAWN_NUMBERS' }
  | { type: 'SET_GROUPS'; groups: GroupAssignment[] }
  | { type: 'UPDATE_GROUP_DRAFT'; patch: Partial<GroupDraftState> }
  | { type: 'TOGGLE_PIN_GROUP_MEMBER'; groupId: string; memberName: string }
  | {
      type: 'MOVE_GROUP_MEMBER';
      fromGroupId: string;
      memberIndex: number;
      toGroupId: string;
    }
  | { type: 'LOAD_SHARED_SETUP'; payload: SharedSetupPayload }
  | { type: 'SAVE_ROSTER'; name: string; members: string[] }
  | { type: 'DELETE_ROSTER'; id: string }
  | { type: 'ADD_ACTIVITY'; activity: ActivityEntry }
  | { type: 'CLEAR_ACTIVITIES' }
  | { type: 'CLEAR_ALL_HISTORY' }
  | { type: 'RESET_ALL' }
  | { type: 'RESTORE_SNAPSHOT'; snapshot: PersistedWorkspaceV2 };

export function workspaceReducer(
  state: PersistedWorkspaceV2,
  action: WorkspaceAction
): PersistedWorkspaceV2 {
  switch (action.type) {
    case 'UPDATE_SETTINGS':
      return { ...state, settings: action.settings };

    case 'ADD_CONTESTANT': {
      const trimmed = action.name.trim();
      if (!trimmed) return state;
      const weight = Math.max(1, Math.min(100, Math.floor(action.weight ?? 1)));
      return {
        ...state,
        contestants: [
          ...state.contestants,
          { id: generateId('item'), name: trimmed, weight },
        ],
      };
    }

    case 'ADD_CONTESTANTS': {
      const created: Contestant[] = action.entries
        .filter((e) => e.name.trim().length > 0)
        .map((e) => ({
          id: generateId('item'),
          name: e.name.trim(),
          weight: Math.max(1, Math.min(100, Math.floor(e.weight ?? 1))),
        }));
      if (created.length === 0) return state;
      return { ...state, contestants: [...state.contestants, ...created] };
    }

    case 'UPDATE_CONTESTANT_WEIGHT': {
      const weight = Math.max(1, Math.min(100, Math.floor(action.weight)));
      return {
        ...state,
        contestants: state.contestants.map((c) =>
          c.id === action.id ? { ...c, weight } : c
        ),
      };
    }

    case 'TOGGLE_CONTESTANT_ABSENT':
      return {
        ...state,
        contestants: state.contestants.map((c) =>
          c.id === action.id ? { ...c, absent: !c.absent } : c
        ),
      };

    case 'RESTORE_ELIMINATED':
      return {
        ...state,
        contestants: state.contestants.map((c) =>
          c.eliminated ? { ...c, eliminated: false } : c
        ),
      };

    case 'DELETE_CONTESTANT':
      return {
        ...state,
        contestants: state.contestants.filter((c) => c.id !== action.id),
      };

    case 'CLEAR_CONTESTANTS':
      return { ...state, contestants: [] };

    case 'REPLACE_CONTESTANTS':
      return {
        ...state,
        contestants: action.names
          .map((n) => n.trim())
          .filter(Boolean)
          .map((name) => ({ id: generateId('item'), name, weight: 1, absent: false, eliminated: false })),
      };

    case 'ADD_PRIZE': {
      const title = action.title.trim();
      if (!title) return state;
      const quantity = Math.max(1, Math.min(99, Math.floor(action.quantity ?? 1)));
      return {
        ...state,
        prizes: [
          ...state.prizes,
          { id: generateId('prize'), title, quantity, awardedCount: 0 },
        ],
      };
    }

    case 'DELETE_PRIZE':
      return {
        ...state,
        prizes: state.prizes.filter((p) => p.id !== action.id),
      };

    case 'RESET_PRIZE_PROGRESS':
      return {
        ...state,
        prizes: state.prizes.map((p) => ({ ...p, awardedCount: 0 })),
      };

    case 'CLEAR_PRIZES':
      return { ...state, prizes: [] };

    case 'RECORD_WHEEL_WIN': {
      const entry: WinnerHistoryEntry = {
        id: generateId('win'),
        name: action.winnerName,
        timestamp: Date.now(),
        ...(action.prizeTitle ? { prize: action.prizeTitle } : {}),
        ...(action.receiptDigest ? { receiptDigest: action.receiptDigest } : {}),
      };
      return {
        ...state,
        winnerHistory: [entry, ...state.winnerHistory],
        totalSpins: state.totalSpins + 1,
        contestants: action.removeAfterDraw
          ? state.contestants.map((c) =>
              c.id === action.winnerId ? { ...c, eliminated: true } : c
            )
          : state.contestants,
        prizes: action.prizeId
          ? state.prizes.map((p) =>
              p.id === action.prizeId
                ? { ...p, awardedCount: Math.min(p.quantity, p.awardedCount + 1) }
                : p
            )
          : state.prizes,
        activities: [action.activity, ...state.activities].slice(0, 50),
      };
    }

    case 'CLEAR_WINNER_HISTORY':
      return { ...state, winnerHistory: [] };

    case 'ADD_NUMBER_BATCH':
      return {
        ...state,
        numberBatches: [action.batch, ...state.numberBatches],
      };

    case 'DELETE_NUMBER_BATCH':
      return {
        ...state,
        numberBatches: state.numberBatches.filter((b) => b.id !== action.id),
      };

    case 'CLEAR_NUMBER_HISTORY':
      return {
        ...state,
        numberBatches: [],
        drawnNumbers: [],
      };

    case 'ADD_DRAWN_NUMBERS': {
      const merged = new Set(state.drawnNumbers);
      action.numbers.forEach((n) => merged.add(n));
      return { ...state, drawnNumbers: [...merged] };
    }

    case 'CLEAR_DRAWN_NUMBERS':
      return { ...state, drawnNumbers: [] };

    case 'SET_GROUPS':
      return { ...state, groups: action.groups };

    case 'UPDATE_GROUP_DRAFT':
      return {
        ...state,
        groupDraft: { ...state.groupDraft, ...action.patch },
      };

    case 'TOGGLE_PIN_GROUP_MEMBER':
      return {
        ...state,
        groups: state.groups.map((g) => {
          if (g.id !== action.groupId) return g;
          const current = g.pinnedMembers ?? [];
          const exists = current.includes(action.memberName);
          return {
            ...g,
            pinnedMembers: exists
              ? current.filter((m) => m !== action.memberName)
              : [...current, action.memberName],
          };
        }),
      };

    case 'MOVE_GROUP_MEMBER': {
      if (action.fromGroupId === action.toGroupId) return state;
      const source = state.groups.find((g) => g.id === action.fromGroupId);
      if (!source || action.memberIndex < 0 || action.memberIndex >= source.members.length) {
        return state;
      }
      const member = source.members[action.memberIndex];
      return {
        ...state,
        groups: state.groups.map((g) => {
          if (g.id === action.fromGroupId) {
            return {
              ...g,
              members: g.members.filter((_, idx) => idx !== action.memberIndex),
              pinnedMembers: (g.pinnedMembers ?? []).filter((m) => m !== member),
            };
          }
          if (g.id === action.toGroupId) {
            return { ...g, members: [...g.members, member] };
          }
          return g;
        }),
      };
    }

    case 'LOAD_SHARED_SETUP': {
      const { payload } = action;
      return {
        ...state,
        settings: {
          ...state.settings,
          ...(payload.mood ? { mood: payload.mood } : {}),
          ...(payload.eventTitle !== undefined ? { eventTitle: payload.eventTitle.slice(0, 80) } : {}),
        },
        ...(payload.contestants
          ? {
              contestants: payload.contestants.map((c) => ({
                id: generateId('item'),
                name: c.name.trim(),
                weight: Math.max(1, Math.min(100, Math.floor(c.weight ?? 1))),
                absent: false,
                eliminated: false,
              })),
            }
          : {}),
        ...(payload.prizes
          ? {
              prizes: payload.prizes.map((p) => ({
                id: generateId('prize'),
                title: p.title.trim(),
                quantity: Math.max(1, Math.min(99, Math.floor(p.quantity))),
                awardedCount: 0,
              })),
            }
          : {}),
        groupDraft: {
          ...state.groupDraft,
          ...(payload.groupRegistry !== undefined ? { registryText: payload.groupRegistry } : {}),
          ...(payload.groupNames !== undefined ? { groupNamesText: payload.groupNames } : {}),
        },
      };
    }

    case 'SAVE_ROSTER': {
      const cleanName = action.name.trim();
      const cleanMembers = action.members.map((m) => m.trim()).filter(Boolean);
      if (!cleanName || cleanMembers.length === 0) return state;
      const existing = state.rosters.find(
        (r) => r.name.toLowerCase() === cleanName.toLowerCase()
      );
      const updatedRoster: SavedRoster = {
        id: existing ? existing.id : generateId('roster'),
        name: cleanName,
        members: cleanMembers,
        updatedAt: Date.now(),
      };
      const nextRosters = existing
        ? state.rosters.map((r) => (r.id === existing.id ? updatedRoster : r))
        : [updatedRoster, ...state.rosters];
      return { ...state, rosters: nextRosters };
    }

    case 'DELETE_ROSTER':
      return {
        ...state,
        rosters: state.rosters.filter((r) => r.id !== action.id),
      };

    case 'ADD_ACTIVITY':
      return {
        ...state,
        activities: [action.activity, ...state.activities].slice(0, 50),
      };

    case 'CLEAR_ACTIVITIES':
      return { ...state, activities: [] };

    case 'CLEAR_ALL_HISTORY':
      return {
        ...state,
        winnerHistory: [],
        numberBatches: [],
        activities: [],
      };

    case 'RESET_ALL':
      return createEmptyWorkspace();

    case 'RESTORE_SNAPSHOT':
      return sanitizeWorkspace(action.snapshot);

    default:
      return state;
  }
}

interface WorkspaceContextValue {
  workspace: PersistedWorkspaceV2;
  dispatch: React.Dispatch<WorkspaceAction>;
  exportJson: () => string;
  importJson: (raw: string) => { ok: boolean; error?: string };
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  children,
  initialState,
}: {
  children: React.ReactNode;
  initialState?: PersistedWorkspaceV2;
}) {
  const [workspace, dispatch] = useReducer(
    workspaceReducer,
    initialState,
    (init) => init ?? loadWorkspace()
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.workspaceV2, JSON.stringify(workspace));
    } catch {
      // ignore quota / storage availability errors
    }
  }, [workspace]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      workspace,
      dispatch,
      exportJson: () => JSON.stringify(workspace, null, 2),
      importJson: (raw: string) => {
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object') {
            return { ok: false, error: 'Invalid backup file format.' };
          }
          dispatch({ type: 'RESTORE_SNAPSHOT', snapshot: sanitizeWorkspace(parsed) });
          return { ok: true };
        } catch {
          return { ok: false, error: 'Could not parse JSON backup file.' };
        }
      },
    }),
    [workspace]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return ctx;
}
