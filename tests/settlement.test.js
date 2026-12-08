import { describe, it, expect } from 'vitest';
import { simplifyDebts, verifySettlement } from '../src/utils/settlement.js';

describe('debt simplification', () => {
  it('circular debts A->B->C->A cancel out completely', () => {
    // A owes B 500, B owes C 500, C owes A 500 => everybody nets to zero
    expect(simplifyDebts({ A: 0, B: 0, C: 0 })).toEqual([]);
  });
  it('chain A owes B 500, B owes C 500 becomes A pays C 500 (one payment)', () => {
    const net = { A: -500, B: 0, C: 500 };
    const plan = simplifyDebts(net);
    expect(plan).toEqual([{ from: 'A', to: 'C', amount: 500 }]);
  });
  it('official scenario shape: three people pay the one who is owed', () => {
    const net = { aman: 490000, riya: -170000, karan: -290000, neha: -30000 };
    const plan = simplifyDebts(net);
    expect(plan).toHaveLength(3);
    expect(plan.every((p) => p.to === 'aman')).toBe(true);
    expect(verifySettlement(net, plan)).toBe(true);
  });
  it('finds the minimum number of payments (better than plain greedy)', () => {
    // groups: (10,-4,-6) and (7,-7) => 3 payments; a plain greedy matching needs 4
    const net = { a: 10, b: -4, c: -6, d: 7, e: -7 };
    const plan = simplifyDebts(net);
    expect(plan).toHaveLength(3);
    expect(verifySettlement(net, plan)).toBe(true);
  });
  it('always clears every balance, never pays more than owed, and is deterministic', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let round = 0; round < 40; round++) {
      const n = 2 + Math.floor(rnd() * 9);
      const net = {};
      let sum = 0;
      for (let i = 0; i < n - 1; i++) {
        const v = Math.round((rnd() - 0.5) * 100000);
        net['m' + i] = v;
        sum += v;
      }
      net['m' + (n - 1)] = -sum;
      const plan = simplifyDebts(net);
      expect(verifySettlement(net, plan)).toBe(true);
      expect(plan.length).toBeLessThanOrEqual(n - 1);
      expect(plan.every((p) => p.amount > 0 && p.from !== p.to)).toBe(true);
      expect(simplifyDebts(net)).toEqual(plan);
    }
  });
  it('handles more than 16 people with the greedy fallback', () => {
    const net = {};
    for (let i = 0; i < 20; i++) net['p' + String(i).padStart(2, '0')] = i < 10 ? 100 : -100;
    expect(verifySettlement(net, simplifyDebts(net))).toBe(true);
  });
});
