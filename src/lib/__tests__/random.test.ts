import { describe, expect, it } from 'vitest';
import {
  computeDrawOdds,
  drawNumbers,
  pickWeightedIndex,
  secureRandomInt,
  secureShuffle,
} from '../random';

describe('random utilities', () => {
  it('secureRandomInt stays within inclusive bounds including negatives', () => {
    for (let i = 0; i < 200; i++) {
      const n = secureRandomInt(-10, 5);
      expect(n).toBeGreaterThanOrEqual(-10);
      expect(n).toBeLessThanOrEqual(5);
      expect(Number.isInteger(n)).toBe(true);
    }
    expect(secureRandomInt(7, 7)).toBe(7);
  });

  it('secureShuffle preserves elements without mutating input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = secureShuffle(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(input);
  });

  it('drawNumbers draws unique sorted values and respects exclusions', () => {
    const excluded = new Set([1, 2, 3]);
    const res = drawNumbers(1, 5, 5, { excluded });
    expect(res).toEqual([4, 5]);

    const empty = drawNumbers(1, 3, 2, { excluded });
    expect(empty).toEqual([]);
  });

  it('drawNumbers handles 100M+ range in O(k) without freezing', () => {
    const start = performance.now();
    const res = drawNumbers(-50_000_000, 50_000_000, 10);
    const elapsed = performance.now() - start;
    expect(res).toHaveLength(10);
    expect(new Set(res).size).toBe(10);
    expect(elapsed).toBeLessThan(200);
  });

  it('drawNumbers supports allowDuplicates', () => {
    const res = drawNumbers(1, 2, 20, { allowDuplicates: true });
    expect(res).toHaveLength(20);
    res.forEach((n) => expect(n === 1 || n === 2).toBe(true));
  });

  it('computeDrawOdds returns null when pool is exhausted and never overflows on huge ranges', () => {
    expect(computeDrawOdds(1, 3, 2, true, new Set([1, 2, 3]))).toBeNull();

    const huge = computeDrawOdds(1, 1_000_000_000, 20, false, new Set());
    expect(huge).not.toBeNull();
    expect(huge?.exactSet).toContain('< ');
    expect(huge?.oneIn).toContain('1 in 10^');
    expect(huge?.n).toBe(1_000_000_000);
  });

  it('pickWeightedIndex returns valid weighted indices', () => {
    expect(pickWeightedIndex([])).toBe(-1);
    for (let i = 0; i < 50; i++) {
      const idx = pickWeightedIndex([0, 10, 0]);
      expect(idx).toBe(1);
    }
  });
});
