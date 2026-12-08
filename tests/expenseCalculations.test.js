import { describe, it, expect } from 'vitest';
import { splitEqual, checkExactSplit } from '../src/utils/splitExpenses.js';
import { validateExpense, computeBalances } from '../src/utils/expenseCalculations.js';
import { toMinor, formatMoney } from '../src/utils/money.js';

const T0 = '2026-12-01T00:00:00.000Z';
const mk = (id, extra = {}) => ({ id, name: id.toUpperCase(), joinedAt: T0, leftAt: null, ...extra });
const members = ['a', 'b', 'c', 'd'].map((id) => mk(id));
const at = '2026-12-02T10:00:00.000Z';

describe('money parsing', () => {
  it('parses decimals into integer minor units', () => {
    expect(toMinor('1200')).toBe(120000);
    expect(toMinor('12.5')).toBe(1250);
    expect(toMinor('0.07')).toBe(7);
    expect(Number.isNaN(toMinor('12.345'))).toBe(true);
    expect(Number.isNaN(toMinor('abc'))).toBe(true);
    expect(Number.isNaN(toMinor('-5'))).toBe(true);
  });
  it('formats INR', () => expect(formatMoney(120000, 'INR')).toContain('1,200.00'));
});

describe('equal split', () => {
  it('splits 1200 among 4 as 300 each', () => {
    expect(Object.values(splitEqual(120000, ['a', 'b', 'c', 'd']))).toEqual([30000, 30000, 30000, 30000]);
  });
  it('shares always add up exactly when the amount does not divide evenly', () => {
    for (const [total, n] of [[100, 3], [1, 4], [99999, 7], [10001, 3], [5, 5], [7, 2]]) {
      const ids = Array.from({ length: n }, (_, i) => 'm' + i);
      const shares = Object.values(splitEqual(total, ids));
      expect(shares.reduce((a, b) => a + b, 0)).toBe(total);
      expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
    }
  });
  it('is deterministic regardless of input order', () => {
    expect(splitEqual(100, ['c', 'a', 'b'])).toEqual(splitEqual(100, ['a', 'b', 'c']));
  });
});

describe('exact split', () => {
  const base = { title: 'Dinner', amountMinor: 120000, spentAt: at, payerId: 'a', method: 'exact', participantIds: ['a', 'b', 'c', 'd'] };
  it('accepts 500+300+250+150 = 1200', () => {
    const r = validateExpense({ ...base, exact: { a: 50000, b: 30000, c: 25000, d: 15000 } }, members);
    expect(r.ok).toBe(true);
    expect(r.participants.reduce((s, p) => s + p.shareMinor, 0)).toBe(120000);
  });
  it('rejects exact amounts that do not add up', () => {
    const r = validateExpense({ ...base, exact: { a: 50000, b: 30000, c: 25000, d: 10000 } }, members);
    expect(r.ok).toBe(false);
    expect(r.diff).toBe(5000);
    expect(checkExactSplit(120000, { a: 1, b: 2 }).ok).toBe(false);
  });
  it('rejects zero/negative/missing exact amounts', () => {
    expect(validateExpense({ ...base, exact: { a: 120000, b: 0, c: 0, d: 0 } }, members).ok).toBe(false);
  });
});

describe('validation', () => {
  it('rejects missing title, bad amount, no participants, unknown payer', () => {
    const r = validateExpense({ title: ' ', amountMinor: NaN, spentAt: at, payerId: 'zzz', method: 'equal', participantIds: [] }, members);
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('balances', () => {
  it('payer who is also in the split does not owe themselves', () => {
    const r = validateExpense({ title: 'Dinner', amountMinor: 120000, spentAt: at, payerId: 'a', method: 'equal', participantIds: ['a', 'b', 'c', 'd'] }, members);
    const bal = computeBalances(members, [{ payerId: 'a', amountMinor: 120000, participants: r.participants }]);
    expect(bal.a).toEqual({ paid: 120000, consumed: 30000, net: 90000 });
    expect(bal.b.net).toBe(-30000);
  });
  it('only selected people are affected', () => {
    const r = validateExpense({ title: 'Cab', amountMinor: 60000, spentAt: at, payerId: 'b', method: 'equal', participantIds: ['b', 'c'] }, members);
    const bal = computeBalances(members, [{ payerId: 'b', amountMinor: 60000, participants: r.participants }]);
    expect(bal.a.net).toBe(0);
    expect(bal.d.net).toBe(0);
    expect(bal.b.net).toBe(30000);
    expect(bal.c.net).toBe(-30000);
  });
  it('net balances always sum to zero', () => {
    const e1 = validateExpense({ title: 'x', amountMinor: 10001, spentAt: at, payerId: 'a', method: 'equal', participantIds: ['a', 'b', 'c'] }, members);
    const e2 = validateExpense({ title: 'y', amountMinor: 777, spentAt: at, payerId: 'c', method: 'equal', participantIds: ['a', 'b', 'c', 'd'] }, members);
    const bal = computeBalances(members, [
      { payerId: 'a', amountMinor: 10001, participants: e1.participants },
      { payerId: 'c', amountMinor: 777, participants: e2.participants },
    ]);
    expect(Object.values(bal).reduce((s, b) => s + b.net, 0)).toBe(0);
  });
});
