import { describe, it, expect } from 'vitest';
import { isEligible, validateExpense, computeBalances, netMap } from '../src/utils/expenseCalculations.js';
import { simplifyDebts, verifySettlement } from '../src/utils/settlement.js';
import { positionAfter, positionForMove, sortStops } from '../src/utils/route.js';

const T = (day, hm = '10:00') => new Date(`2026-12-0${day}T${hm}:00+05:30`).toISOString();
const members = [
  { id: 'aman', name: 'Aman', joinedAt: T(1, '08:00'), leftAt: null },
  { id: 'riya', name: 'Riya', joinedAt: T(1, '08:00'), leftAt: null },
  { id: 'karan', name: 'Karan', joinedAt: T(1, '08:00'), leftAt: null },
  { id: 'neha', name: 'Neha', joinedAt: T(4, '09:00'), leftAt: null },
];
const mkExp = (o, isAdmin = true) => {
  const r = validateExpense({ method: 'equal', ...o }, members, isAdmin);
  return { r, e: { payerId: o.payerId, amountMinor: o.amountMinor, participants: r.participants } };
};

describe('late joiner', () => {
  it('is not eligible before joining, eligible after', () => {
    expect(isEligible(members[3], T(1))).toBe(false);
    expect(isEligible(members[3], T(2, '20:30'))).toBe(false);
    expect(isEligible(members[3], T(4, '11:00'))).toBe(true);
  });
  it('cannot be added to an earlier expense without an admin override', () => {
    const { r } = mkExp({ title: 'Hotel', amountMinor: 900000, spentAt: T(1), payerId: 'aman', participantIds: ['aman', 'riya', 'karan', 'neha'] });
    expect(r.ok).toBe(false);
    expect(r.errors.join(' ')).toMatch(/Neha/);
  });
  it('admin can explicitly include her; a normal member cannot', () => {
    const input = { title: 'Hotel', amountMinor: 900000, spentAt: T(1), payerId: 'aman', participantIds: ['aman', 'neha'], overrides: { neha: true } };
    expect(mkExp(input, true).r.ok).toBe(true);
    expect(mkExp(input, true).r.participants.find((p) => p.memberId === 'neha').override).toBe(true);
    expect(mkExp(input, false).r.ok).toBe(false);
  });
});

describe('early leaver', () => {
  const leaver = { id: 'karan', name: 'Karan', joinedAt: T(1, '08:00'), leftAt: T(3, '12:00') };
  it('is not charged after the exit time', () => {
    expect(isEligible(leaver, T(3, '11:00'))).toBe(true);
    expect(isEligible(leaver, T(4, '11:00'))).toBe(false);
    const ms = [members[0], members[1], leaver];
    const r = validateExpense({ title: 'Lunch', amountMinor: 30000, spentAt: T(4, '13:00'), payerId: 'aman', method: 'equal', participantIds: ['aman', 'riya', 'karan'] }, ms, true);
    expect(r.ok).toBe(false);
  });
});

describe('official Rajasthan scenario (calculated, not hardcoded)', () => {
  const hotel = mkExp({ title: 'Jaipur hotel', amountMinor: 900000, spentAt: T(1), payerId: 'aman', participantIds: ['aman', 'riya', 'karan'] });
  const dinner = mkExp({ title: 'Dinner', amountMinor: 240000, spentAt: T(2, '20:30'), payerId: 'riya', participantIds: ['aman', 'riya', 'karan'] });
  const scooter = mkExp({ title: 'Scooter', amountMinor: 120000, spentAt: T(4, '11:00'), payerId: 'karan', participantIds: ['aman', 'riya', 'karan', 'neha'] });
  const all = [hotel, dinner, scooter];
  it('all expenses are valid', () => all.forEach((x) => expect(x.r.ok).toBe(true)));
  const bal = computeBalances(members, all.map((x) => x.e));
  it('Neha is only charged for the scooter', () => {
    expect(bal.neha).toEqual({ paid: 0, consumed: 30000, net: -30000 });
  });
  it('balances reconcile to zero', () => expect(Object.values(bal).reduce((s, b) => s + b.net, 0)).toBe(0));
  it('final settlement', () => {
    const net = netMap(bal);
    const plan = simplifyDebts(net);
    expect(net).toEqual({ aman: 490000, riya: -170000, karan: -290000, neha: -30000 });
    expect(plan).toEqual([
      { from: 'karan', to: 'aman', amount: 290000 },
      { from: 'neha', to: 'aman', amount: 30000 },
      { from: 'riya', to: 'aman', amount: 170000 },
    ]);
    expect(verifySettlement(net, plan)).toBe(true);
  });
});

describe('route ordering', () => {
  const stops = [1, 2, 3, 4].map((n) => ({ id: 's' + n, position: n }));
  it('inserting between two stops keeps the order', () => {
    const p = positionAfter(stops, 's2');
    expect(p).toBeGreaterThan(2);
    expect(p).toBeLessThan(3);
    const next = sortStops([...stops, { id: 'new', position: p }]).map((s) => s.id);
    expect(next).toEqual(['s1', 's2', 'new', 's3', 's4']);
  });
  it('repeated insertions in the same gap stay ordered', () => {
    let list = [...stops];
    for (let i = 0; i < 20; i++) list.push({ id: 'x' + i, position: positionAfter(list, 's1') });
    const ids = sortStops(list).map((s) => s.id);
    expect(ids[0]).toBe('s1');
    expect(ids[ids.length - 1]).toBe('s4');
    expect(ids[1]).toBe('x19');
  });
  it('moves a stop up and down', () => {
    const up = positionForMove(stops, 's3', -1);
    expect(sortStops(stops.map((s) => (s.id === 's3' ? { ...s, position: up } : s))).map((s) => s.id)).toEqual(['s1', 's3', 's2', 's4']);
    const down = positionForMove(stops, 's2', 1);
    expect(sortStops(stops.map((s) => (s.id === 's2' ? { ...s, position: down } : s))).map((s) => s.id)).toEqual(['s1', 's3', 's2', 's4']);
    expect(positionForMove(stops, 's1', -1)).toBeNull();
    expect(positionForMove(stops, 's4', 1)).toBeNull();
  });
});
