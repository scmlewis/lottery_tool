export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const UINT32_MAX_PLUS_ONE = 0x1_0000_0000;

export function secureRandomUint32(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

/** Cryptographically fair uniform float in [0, 1). */
export function secureRandomFloat(): number {
  return secureRandomUint32() / UINT32_MAX_PLUS_ONE;
}

/**
 * Cryptographically fair unbiased integer in [min, max] inclusive.
 * Uses rejection sampling to eliminate modulo bias.
 */
export function secureRandomInt(min: number, max: number): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  const range = hi - lo + 1;
  if (range <= 1) return lo;

  if (range <= UINT32_MAX_PLUS_ONE) {
    const limit = UINT32_MAX_PLUS_ONE - (UINT32_MAX_PLUS_ONE % range);
    let value: number;
    do {
      value = secureRandomUint32();
    } while (value >= limit);
    return lo + (value % range);
  }

  // Fallback for ranges exceeding 2^32 (up to Number.MAX_SAFE_INTEGER)
  const buf = new Uint32Array(2);
  const maxSafe = Number.MAX_SAFE_INTEGER + 1;
  const limit = maxSafe - (maxSafe % range);
  let value: number;
  do {
    crypto.getRandomValues(buf);
    // Combine top 21 bits of buf[0] with 32 bits of buf[1] -> 53-bit unsigned int
    value = (buf[0] >>> 11) * UINT32_MAX_PLUS_ONE + buf[1];
  } while (value >= limit);
  return lo + (value % range);
}

/** Cryptographically fair Fisher-Yates shuffle (non-mutating). */
export function secureShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Selects an index proportional to positive weights using CSPRNG. */
export function pickWeightedIndex(weights: readonly number[]): number {
  if (weights.length === 0) return -1;
  let total = 0;
  for (const w of weights) {
    total += Math.max(0, w);
  }
  if (total <= 0) {
    return secureRandomInt(0, weights.length - 1);
  }
  const threshold = secureRandomFloat() * total;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += Math.max(0, weights[i]);
    if (threshold < acc) return i;
  }
  return weights.length - 1;
}

export interface DrawNumbersOptions {
  allowDuplicates?: boolean;
  excluded?: ReadonlySet<number>;
}

/**
 * Draws `count` numbers from [min, max] inclusive in O(count) time & memory
 * for large ranges, avoiding full-range array allocation.
 */
export function drawNumbers(
  min: number,
  max: number,
  count: number,
  options: DrawNumbersOptions = {}
): number[] {
  const { allowDuplicates = false, excluded } = options;
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  const rangeSize = hi - lo + 1;
  const requested = Math.max(0, Math.floor(count));

  if (rangeSize <= 0 || requested === 0) return [];

  let excludedInRange = 0;
  if (excluded && excluded.size > 0) {
    excluded.forEach((num) => {
      if (num >= lo && num <= hi && Number.isInteger(num)) {
        excludedInRange++;
      }
    });
  }

  const availableCount = rangeSize - excludedInRange;
  if (availableCount <= 0) return [];

  if (allowDuplicates) {
    const result: number[] = [];
    // If most of the small range is excluded, build the remaining list directly.
    if (rangeSize <= 10_000 && excludedInRange > rangeSize / 2) {
      const pool: number[] = [];
      for (let v = lo; v <= hi; v++) {
        if (!excluded?.has(v)) pool.push(v);
      }
      for (let i = 0; i < requested; i++) {
        result.push(pool[secureRandomInt(0, pool.length - 1)]);
      }
      return result.sort((a, b) => a - b);
    }

    for (let i = 0; i < requested; i++) {
      let candidate: number;
      do {
        candidate = secureRandomInt(lo, hi);
      } while (excluded?.has(candidate));
      result.push(candidate);
    }
    return result.sort((a, b) => a - b);
  }

  const k = Math.min(requested, availableCount);

  // Small range: direct pool + partial Fisher-Yates (fast and handles heavy exclusion)
  if (rangeSize <= 10_000) {
    const pool: number[] = [];
    for (let v = lo; v <= hi; v++) {
      if (!excluded?.has(v)) pool.push(v);
    }
    for (let i = 0; i < k; i++) {
      const j = secureRandomInt(i, pool.length - 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, k).sort((a, b) => a - b);
  }

  // Large range (> 10,000): O(k) rejection sampling (guaranteed fast when k + excluded << rangeSize)
  const picked = new Set<number>();
  while (picked.size < k) {
    const candidate = secureRandomInt(lo, hi);
    if (!excluded?.has(candidate)) {
      picked.add(candidate);
    }
  }
  return [...picked].sort((a, b) => a - b);
}

export interface OddsSummary {
  exactSet: string;
  oneIn: string;
  perNumber: string;
  n: number;
  k: number;
}

/** Computes ln(C(n, k)) without floating-point overflow. */
export function logCombinations(n: number, k: number): number {
  const r = Math.min(k, n - k);
  let sum = 0;
  for (let i = 1; i <= r; i++) {
    sum += Math.log(n - r + i) - Math.log(i);
  }
  return sum;
}

export function computeDrawOdds(
  min: number,
  max: number,
  quantity: number,
  excludeDrawn: boolean,
  drawnNumbers: ReadonlySet<number>,
  allowDuplicates = false
): OddsSummary | null {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  const rangeSize = hi - lo + 1;
  if (rangeSize <= 0) return null;

  let excludedInRange = 0;
  if (excludeDrawn && drawnNumbers.size > 0) {
    drawnNumbers.forEach((num) => {
      if (num >= lo && num <= hi && Number.isInteger(num)) {
        excludedInRange++;
      }
    });
  }

  const n = rangeSize - excludedInRange;
  const k = allowDuplicates ? Math.max(0, Math.floor(quantity)) : Math.min(n, Math.max(0, Math.floor(quantity)));
  if (n <= 0 || k <= 0) return null;

  const formatPct = (p: number, digits: number) => {
    const pct = p * 100;
    if (pct === 0 || (pct > 0 && pct < 1 / 10 ** digits)) {
      return `< ${(1 / 10 ** digits).toFixed(digits)}%`;
    }
    return `${pct.toFixed(digits)}%`;
  };

  const logComb = allowDuplicates ? k * Math.log(n) : logCombinations(n, k);
  const exactProb = logComb > 700 ? 0 : Math.exp(-logComb);
  const oneInNum = logComb > 300 ? Infinity : Math.round(Math.exp(logComb));
  const oneIn = Number.isFinite(oneInNum)
    ? `1 in ${oneInNum.toLocaleString()}`
    : `1 in 10^${Math.round(logComb / Math.LN10)}`;

  const perNumberProb = allowDuplicates ? 1 - Math.pow(1 - 1 / n, k) : k / n;

  return {
    exactSet: formatPct(exactProb, 6),
    oneIn,
    perNumber: formatPct(perNumberProb, 2),
    n,
    k,
  };
}
