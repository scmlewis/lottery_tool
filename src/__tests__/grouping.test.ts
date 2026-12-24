import { describe, expect, it } from 'vitest';
import { buildGroups, parseNames, parseWeightedNames } from '../grouping';
import { PairRule } from '../types';

describe('grouping utilities', () => {
  it('parses newline and comma-separated names', () => {
    expect(parseNames('Alice, Bob\nCharlie\n\n  Dana  ')).toEqual([
      'Alice',
      'Bob',
      'Charlie',
      'Dana',
    ]);
  });

  it('parses weighted names with * or x syntax', () => {
    expect(parseWeightedNames('Alice * 3\nBob x2\nCharlie')).toEqual([
      { name: 'Alice', weight: 3 },
      { name: 'Bob', weight: 2 },
      { name: 'Charlie', weight: 1 },
    ]);
  });

  it('builds balanced groups by count and by size with custom names', () => {
    const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
    const byCount = buildGroups(names, 'count', 3, ['Red', 'Blue']);
    expect(byCount.map((g) => g.name)).toEqual(['Red', 'Blue', 'Group 3']);
    expect(byCount.map((g) => g.members.length)).toEqual([3, 2, 2]);

    const bySize = buildGroups(names, 'size', 3);
    expect(bySize).toHaveLength(3);
    expect(bySize.map((g) => g.members.length)).toEqual([3, 2, 2]);
  });

  it('satisfies keep-apart and keep-together pair rules', () => {
    const names = ['Alice', 'Bob', 'Charlie', 'Dana', 'Eve', 'Frank'];
    const rules: PairRule[] = [
      { id: '1', a: 'Alice', b: 'Bob', type: 'apart' },
      { id: '2', a: 'Charlie', b: 'Dana', type: 'together' },
    ];
    const groups = buildGroups(names, 'count', 2, [], rules);
    const findGroup = (name: string) => groups.findIndex((g) => g.members.includes(name));
    expect(findGroup('Alice')).not.toBe(findGroup('Bob'));
    expect(findGroup('Charlie')).toBe(findGroup('Dana'));
  });
});
