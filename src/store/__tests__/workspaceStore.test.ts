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

  it('removes exact winning contestant ID even when duplicate names exist', () => {
    let state = createEmptyWorkspace();
    state = {
      ...state,
      contestants: [
        { id: 'id-1', name: 'Alex', weight: 1 },
        { id: 'id-2', name: 'Alex', weight: 1 },
      ],
    };

    state = workspaceReducer(state, {
      type: 'RECORD_WHEEL_WIN',
      winnerId: 'id-2',
      winnerName: 'Alex',
      removeAfterDraw: true,
      activity: {
        id: 'act-1',
        title: 'Spun "Alex"',
        subtitle: 'Wheel Mode',
        type: 'wheel',
        timestamp: Date.now(),
      },
    });

    expect(state.contestants).toEqual([{ id: 'id-1', name: 'Alex', weight: 1 }]);
    expect(state.totalSpins).toBe(1);
    expect(state.winnerHistory[0].name).toBe('Alex');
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
