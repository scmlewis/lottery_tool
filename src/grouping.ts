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

export function toAssignments(
  plans: readonly GroupPlan[],
  colors: readonly string[],
  pinnedByGroupIndex: readonly (readonly string[])[] = []
): GroupAssignment[] {
  return plans.map((plan, index) => ({
    id: generateId('group'),
    name: plan.name,
    members: plan.members,
    color: colors[index % colors.length],
    pinnedMembers: pinnedByGroupIndex[index] ? [...pinnedByGroupIndex[index]] : [],
  }));
}

/**
 * Re-organizes members into balanced groups while preserving any pinned members
 * in their locked group slots (Priya — Facilitator persona).
 */
export function buildGroupsWithPins(
  names: readonly string[],
  strategy: GroupingStrategy,
  value: number,
  customNames: readonly string[] = [],
  rules: readonly PairRule[] = [],
  existingGroups: readonly GroupAssignment[] = []
): { plans: GroupPlan[]; pinnedByGroup: string[][] } {
  if (names.length === 0) return { plans: [], pinnedByGroup: [] };

  const amount = Math.max(1, Math.floor(value));
  const groupCount =
    strategy === 'count' ? Math.min(amount, names.length) : Math.ceil(names.length / amount);

  const availableCounts = new Map<string, number>();
  names.forEach((n) => availableCounts.set(n, (availableCounts.get(n) ?? 0) + 1));

  const pinnedByGroup: string[][] = Array.from({ length: groupCount }, () => []);
  existingGroups.slice(0, groupCount).forEach((group, idx) => {
    (group.pinnedMembers ?? []).forEach((pinnedName) => {
      const rem = availableCounts.get(pinnedName) ?? 0;
      if (rem > 0) {
        pinnedByGroup[idx].push(pinnedName);
        availableCounts.set(pinnedName, rem - 1);
      }
    });
  });

  const hasPins = pinnedByGroup.some((list) => list.length > 0);
  if (!hasPins) {
    return {
      plans: buildGroups(names, strategy, value, customNames, rules),
      pinnedByGroup,
    };
  }

  // Remaining unpinned members
  const unpinned: string[] = [];
  availableCounts.forEach((count, member) => {
    for (let i = 0; i < count; i++) unpinned.push(member);
  });

  const shuffledUnpinned = secureShuffle(unpinned);

  const plans: GroupPlan[] = Array.from({ length: groupCount }, (_, index) => ({
    name: customNames[index]?.trim() || existingGroups[index]?.name || `Group ${index + 1}`,
    members: [...pinnedByGroup[index]],
  }));

  // Deal unpinned members into whichever group currently has the fewest members
  for (const member of shuffledUnpinned) {
    let targetIdx = 0;
    for (let i = 1; i < plans.length; i++) {
      if (plans[i].members.length < plans[targetIdx].members.length) {
        targetIdx = i;
      }
    }
    plans[targetIdx].members.push(member);
  }

  return {
    plans: plans.filter((g) => g.members.length > 0),
    pinnedByGroup,
  };
}
