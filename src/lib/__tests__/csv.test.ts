import { describe, expect, it } from 'vitest';
import { buildCsv, escapeCsvCell } from '../csv';

describe('csv utilities', () => {
  it('escapes quotes and neutralizes spreadsheet formula prefixes', () => {
    expect(escapeCsvCell('Alice "Ace"')).toBe('"Alice ""Ace"""');
    expect(escapeCsvCell('=CMD()')).toBe('"\'=CMD()"');
    expect(escapeCsvCell('+1234')).toBe('"\'+1234"');
    expect(escapeCsvCell('-5')).toBe('"\'-5"');
    expect(escapeCsvCell('@SUM(A1)')).toBe('"\'@SUM(A1)"');
  });

  it('prepends UTF-8 BOM for Excel Unicode compatibility', () => {
    const csv = buildCsv([
      ['Group', 'Member'],
      ['組別一', '張小明'],
    ]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"組別一","張小明"');
  });
});
