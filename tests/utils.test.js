import { describe, it, expect } from 'vitest';
import { eachDay, dayNumber, dayKey, toLocalInput, fromLocalInput } from '../src/utils/dateHelpers.js';
import { formatSigned, fromMinor } from '../src/utils/money.js';
import { stayLabel } from '../src/utils/route.js';
import { checkExactSplit } from '../src/utils/splitExpenses.js';
import { categoryTotals, dailyTotals, totalSpent, eligibleMembers } from '../src/utils/expenseCalculations.js';

describe('date helpers', () => {
  it('lists every day of a range and numbers trip days from 1', () => {
    expect(eachDay('2026-12-01', '2026-12-06')).toHaveLength(6);
    expect(dayNumber('2026-12-01', '2026-12-04T11:00:00')).toBe(4);
    expect(dayKey('2026-12-04T11:00:00')).toBe('2026-12-04');
  });
  it('round-trips datetime-local values', () => {
    const iso = '2026-12-04T05:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput(null)).toBe('');
  });
});
describe('formatting and totals', () => {
  it('formats signed money and minor units', () => {
    expect(formatSigned(-30000, 'INR')).toBe('-₹300.00');
    expect(formatSigned(0, 'INR')).toBe('₹0.00');
    expect(fromMinor(1250)).toBe('12.50');
  });
  it('computes stay durations', () => {
    expect(stayLabel('2026-12-01T00:00:00Z', '2026-12-03T06:00:00Z')).toBe('2d 6h');
    expect(stayLabel(null, null)).toBe('');
  });
  it('totals expenses by category and day', () => {
    const ex = [{ amountMinor: 100, category: 'food', spentAt: '2026-12-02T10:00:00' }, { amountMinor: 50, category: 'food', spentAt: '2026-12-02T20:00:00' }, { amountMinor: 25, category: 'stay', spentAt: '2026-12-03T10:00:00' }];
    expect(totalSpent(ex)).toBe(175);
    expect(categoryTotals(ex)).toEqual({ food: 150, stay: 25 });
    expect(Object.values(dailyTotals(ex))).toEqual([150, 25]);
  });
  it('filters eligible members at a time', () => {
    const ms = [{ id: 'a', joinedAt: '2026-12-01T00:00:00Z', leftAt: null }, { id: 'b', joinedAt: '2026-12-05T00:00:00Z', leftAt: null }];
    expect(eligibleMembers(ms, '2026-12-02T00:00:00Z').map((m) => m.id)).toEqual(['a']);
    expect(checkExactSplit(100, { a: 60, b: 40 }).ok).toBe(true);
  });
});
