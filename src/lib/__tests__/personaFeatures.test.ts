import { describe, expect, it } from 'vitest';
import { createDrawReceipt, formatReceiptForChat } from '../fairness';
import { buildShareUrl, parseShareHash } from '../shareLink';
import { buildGroupsWithPins } from '../../grouping';

describe('persona-driven features', () => {
  it('generates verifiable SHA-256 draw receipts and chat-ready text (Devon)', async () => {
    const receipt = await createDrawReceipt({
      id: 'rcpt-1',
      mode: 'wheel',
      poolSummary: '12 eligible entries (total weight 14)',
      outcome: 'Maya Lin',
      prize: 'Grand Prize',
    });

    expect(receipt.digest).toMatch(/^[0-9A-F]{16}$/);
    const formatted = formatReceiptForChat(receipt);
    expect(formatted).toContain('Prize: Grand Prize');
    expect(formatted).toContain('Outcome: Maya Lin');
    expect(formatted).toContain(`#${receipt.digest}`);
  });

  it('round-trips shareable setup links with Unicode names and prizes (Maya)', () => {
    const url = buildShareUrl('https://scmlewis.github.io/lottery_tool/', {
      contestants: [
        { id: '1', name: '張小明', weight: 3 },
        { id: '2', name: 'Priya Nair', weight: 1 },
      ],
      prizes: [{ id: 'p1', title: 'Grand Prize — MacBook', quantity: 1, awardedCount: 0 }],
      groupRegistry: 'Alice\nBob',
      groupNames: 'Team Alpha',
    });

    const hash = url.slice(url.indexOf('#'));
    const decoded = parseShareHash(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.contestants).toEqual([
      { name: '張小明', weight: 3 },
      { name: 'Priya Nair' },
    ]);
    expect(decoded?.prizes).toEqual([{ title: 'Grand Prize — MacBook', quantity: 1 }]);
    expect(decoded?.groupRegistry).toBe('Alice\nBob');
  });

  it('preserves pinned members in their locked groups across re-shuffles (Priya)', () => {
    const names = ['Captain A', 'Captain B', 'M1', 'M2', 'M3', 'M4'];
    const existing = [
      {
        id: 'g1',
        name: 'Alpha',
        members: ['Captain A', 'M1', 'M2'],
        color: 'border-primary',
        pinnedMembers: ['Captain A'],
      },
      {
        id: 'g2',
        name: 'Beta',
        members: ['Captain B', 'M3', 'M4'],
        color: 'border-blue-500',
        pinnedMembers: ['Captain B'],
      },
    ];

    for (let i = 0; i < 15; i++) {
      const { plans, pinnedByGroup } = buildGroupsWithPins(
        names,
        'count',
        2,
        ['Alpha', 'Beta'],
        [],
        existing
      );
      expect(plans[0].members).toContain('Captain A');
      expect(plans[1].members).toContain('Captain B');
      expect(plans[0].members).toHaveLength(3);
      expect(plans[1].members).toHaveLength(3);
      expect(pinnedByGroup).toEqual([['Captain A'], ['Captain B']]);
    }
  });
});
