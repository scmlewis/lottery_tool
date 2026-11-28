import { GroupAssignment } from './types';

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

export function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Splits names into groups.
 * - `count`: exactly K balanced groups (sizes differ by at most one).
 * - `size`: groups of up to N members, with the remainder in the final group.
 */
export function buildGroups(
  names: string[],
  strategy: GroupingStrategy,
  value: number,
  customNames: string[] = []
): GroupPlan[] {
  if (names.length === 0) return [];

  const amount = Math.max(1, Math.floor(value));
  const groupCount =
    strategy === 'count' ? Math.min(amount, names.length) : Math.ceil(names.length / amount);

  const groups: GroupPlan[] = Array.from({ length: groupCount }, (_, index) => ({
    name: customNames[index]?.trim() || `Group ${index + 1}`,
    members: [],
  }));

  names.forEach((name, index) => {
    const target = strategy === 'count' ? index % groupCount : Math.floor(index / amount);
    groups[target].members.push(name);
  });

  return groups.filter((group) => group.members.length > 0);
}

export function toAssignments(plans: GroupPlan[], colors: string[]): GroupAssignment[] {
  return plans.map((plan, index) => ({
    id: `group-assign-${index}-${Date.now()}`,
    name: plan.name,
    members: plan.members,
    color: colors[index % colors.length],
  }));
}
