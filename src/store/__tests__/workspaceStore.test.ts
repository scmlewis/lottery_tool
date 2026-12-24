import { describe, expect, it } from 'vitest';
import {
  createEmptyWorkspace,
  loadWorkspace,
  sanitizeWorkspace,
  workspaceReducer,
} from '../workspaceStore';
import { STORAGE_KEYS } from '../../storageKeys';

describe('workspaceStore', () => {
  it('migrates legacy v1 localStorage keys into v2 schema', () => {
    localStorage.setItem(
      STORAGE_KEYS.contestants,
      JSON.stringify([{ id: 'c1', name: 'Alice' }])
    );
    localStorage.setItem(STORAGE_KEYS.totalSpins, '7');
    localStorage.setItem(STORAGE_KEYS.drawnNumbers, JSON.stringify([4, 8, 15]));
    localStorage.setItem(
      STORAGE_KEYS.settings,
      JSON.stringify({ soundEnabled: false, autoAdvanceSeconds: 5 })
    );

    const loaded = loadWorkspace();
    expect(loaded.version).toBe(2);
    expect(loaded.contestants).toHaveLength(1);
    expect(loaded.contestants[0].name).toBe('Alice');
    expect(loaded.contestants[0].weight).toBe(1);
    expect(loaded.totalSpins).toBe(7);
    expect(loaded.drawnNumbers).toEqual([4, 8, 15]);
    expect(loaded.settings.soundEnabled).toBe(false);
    expect(loaded.settings.autoAdvanceSeconds).toBe(5);
  });

  it('marks exact winning contestant eliminated (restorable) and advances prize queue', () => {
    let state = createEmptyWorkspace();
    state = {
      ...state,
      contestants: [
        { id: 'id-1', name: 'Alex', weight: 1, absent: false, eliminated: false },
        { id: 'id-2', name: 'Alex', weight: 1, absent: false, eliminated: false },
      ],
      prizes: [{ id: 'p-1', title: 'Grand Prize', quantity: 2, awardedCount: 0 }],
    };

    state = workspaceReducer(state, {
      type: 'RECORD_WHEEL_WIN',
      winnerId: 'id-2',
      winnerName: 'Alex',
      removeAfterDraw: true,
      prizeId: 'p-1',
      prizeTitle: 'Grand Prize',
      receiptDigest: 'ABCDEF1234567890',
      activity: {
        id: 'act-1',
        title: 'Awarded "Grand Prize" to Alex',
        subtitle: 'Wheel Mode',
        type: 'wheel',
        timestamp: Date.now(),
      },
    });

    expect(state.contestants.find((c) => c.id === 'id-1')?.eliminated).toBe(false);
    expect(state.contestants.find((c) => c.id === 'id-2')?.eliminated).toBe(true);
    expect(state.prizes[0].awardedCount).toBe(1);
    expect(state.winnerHistory[0].prize).toBe('Grand Prize');
    expect(state.winnerHistory[0].receiptDigest).toBe('ABCDEF1234567890');

    state = workspaceReducer(state, { type: 'RESTORE_ELIMINATED' });
    expect(state.contestants.every((c) => !c.eliminated)).toBe(true);
  });

  it('moves members between groups cleanly', () => {
    const state = {
      ...createEmptyWorkspace(),
      groups: [
        { id: 'g1', name: 'Team A', members: ['Alice', 'Bob'], color: 'border-primary' },
        { id: 'g2', name: 'Team B', members: ['Charlie'], color: 'border-blue-500' },
      ],
    };

    const next = workspaceReducer(state, {
      type: 'MOVE_GROUP_MEMBER',
      fromGroupId: 'g1',
      memberIndex: 1,
      toGroupId: 'g2',
    });

    expect(next.groups[0].members).toEqual(['Alice']);
    expect(next.groups[1].members).toEqual(['Charlie', 'Bob']);
  });

  it('sanitizes malformed backup data safely', () => {
    const clean = sanitizeWorkspace({ settings: { autoAdvanceSeconds: 999 }, totalSpins: -5 });
    expect(clean.settings.autoAdvanceSeconds).toBe(30);
    expect(clean.totalSpins).toBe(0);
    expect(clean.contestants).toEqual([]);
  });
});
