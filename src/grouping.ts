import { GroupAssignment, PairRule } from './types';
import { generateId, secureShuffle } from './lib/random';

export type GroupingStrategy = 'count' | 'size';

export interface GroupPlan {
  name: string;
  members: string[];
}

export function parseNames(text: string): string[] {
  return text
    .split(/[\n,]+/)
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
}

/**
 * Parses weighted lines for Wheel Mode, supporting `Name * 3` or `Name x3` syntax.
 */
export function parseWeightedNames(text: string): Array<{ name: string; weight: number }> {
  return parseNames(text).map((entry) => {
    const match = entry.match(/^(.*?)\s*[*x×]\s*(\d+)$/i);
    if (match && match[1].trim().length > 0) {
      const weight = Math.max(1, Math.min(100, parseInt(match[2], 10)));
      return { name: match[1].trim(), weight };
    }
    return { name: entry, weight: 1 };
  });
}

export function shuffle<T>(items: readonly T[]): T[] {
  return secureShuffle(items);
}

function scoreViolations(groups: readonly GroupPlan[], rules: readonly PairRule[]): number {
  if (rules.length === 0) return 0;
  const memberToGroup = new Map<string, number>();
  groups.forEach((g, idx) => {
    g.members.forEach((m) => memberToGroup.set(m.toLowerCase(), idx));
  });

  let violations = 0;
  for (const rule of rules) {
    const ga = memberToGroup.get(rule.a.trim().toLowerCase());
    const gb = memberToGroup.get(rule.b.trim().toLowerCase());
    if (ga === undefined || gb === undefined) continue;
    if (rule.type === 'apart' && ga === gb) violations++;
    if (rule.type === 'together' && ga !== gb) violations++;
  }
  return violations;
}

function splitOnce(
  orderedNames: readonly string[],
  strategy: GroupingStrategy,
  value: number,
  customNames: readonly string[]
): GroupPlan[] {
  if (orderedNames.length === 0) return [];

  const amount = Math.max(1, Math.floor(value));
  const groupCount =
    strategy === 'count'
      ? Math.min(amount, orderedNames.length)
      : Math.ceil(orderedNames.length / amount);

  const groups: GroupPlan[] = Array.from({ length: groupCount }, (_, index) => ({
    name: customNames[index]?.trim() || `Group ${index + 1}`,
    members: [],
  }));

  if (strategy === 'size') {
    const base = Math.floor(orderedNames.length / groupCount);
    const extra = orderedNames.length % groupCount;
    let cursor = 0;
    groups.forEach((group, index) => {
      const size = base + (index < extra ? 1 : 0);
      group.members = orderedNames.slice(cursor, cursor + size);
      cursor += size;
    });
  } else {
    orderedNames.forEach((name, index) => {
      groups[index % groupCount].members.push(name);
    });
  }

  return groups.filter((group) => group.members.length > 0);
}

/**
 * Splits names into balanced groups, optionally trying multiple shuffles to satisfy
 * keep-apart and keep-together pair rules.
 */
export function buildGroups(
  names: readonly string[],
  strategy: GroupingStrategy,
  value: number,
  customNames: readonly string[] = [],
  rules: readonly PairRule[] = []
): GroupPlan[] {
  if (names.length === 0) return [];

  const activeRules = rules.filter((r) => r.a.trim() && r.b.trim() && r.a.trim().toLowerCase() !== r.b.trim().toLowerCase());
  if (activeRules.length === 0) {
    return splitOnce(names, strategy, value, customNames);
  }

  let bestPlan = splitOnce(names, strategy, value, customNames);
  let bestScore = scoreViolations(bestPlan, activeRules);
  if (bestScore === 0) return bestPlan;

  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = splitOnce(secureShuffle(names), strategy, value, customNames);
    const score = scoreViolations(candidate, activeRules);
    if (score < bestScore) {
      bestPlan = candidate;
      bestScore = score;
      if (bestScore === 0) break;
    }
  }

  return bestPlan;
}

export function toAssignments(plans: readonly GroupPlan[], colors: readonly string[]): GroupAssignment[] {
  return plans.map((plan, index) => ({
    id: generateId('group'),
    name: plan.name,
    members: plan.members,
    color: colors[index % colors.length],
  }));
}
