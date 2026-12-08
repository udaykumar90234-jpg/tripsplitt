// Runs the REAL local backend + services end-to-end (no mocks of our own code) with an in-memory localStorage.
import { describe, it, expect, beforeAll, vi } from 'vitest';

const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
let svc;
beforeAll(async () => {
  vi.stubGlobal('localStorage', memStore());
  vi.stubGlobal('sessionStorage', memStore());
  vi.stubGlobal('BroadcastChannel', undefined);
  vi.stubGlobal('window', undefined);
  svc = {
    backend: (await import('../src/services/backend.js')).default,
    demo: await import('../src/services/demoTrip.js'),
    exp: await import('../src/services/expenseService.js'),
    calc: await import('../src/utils/expenseCalculations.js'),
    settle: await import('../src/utils/settlement.js'),
  };
});

describe('Rajasthan demo through the real services', () => {
  it('builds the scenario and produces the expected, calculated settlement', async () => {
    const tripId = await svc.demo.startLocalDemoSession();
    const b = await svc.backend.getBundle(tripId);
    expect(b.stops.map((s) => s.name)).toEqual(['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur']);
    expect(b.stops.map((s) => s.travelMode)).toEqual(['car', 'train', 'car', 'car', 'bus']);
    expect(b.members.map((m) => m.name)).toEqual(['Aman', 'Riya', 'Karan', 'Neha']);
    expect(b.expenses).toHaveLength(3);
    const bal = svc.calc.computeBalances(b.members, b.expenses);
    const name = (id) => b.members.find((m) => m.id === id).name;
    const neha = b.members.find((m) => m.name === 'Neha');
    expect(bal[neha.id].consumed).toBe(30000); // not charged for hotel or dinner
    const plan = svc.settle.simplifyDebts(svc.calc.netMap(bal)).map((p) => `${name(p.from)}>${name(p.to)}:${p.amount}`).sort();
    expect(plan).toEqual(['Karan>Aman:290000', 'Neha>Aman:30000', 'Riya>Aman:170000']);
  });

  it('is idempotent for the demo session and enforces rules in the service layer', async () => {
    const again = await svc.demo.startLocalDemoSession();
    const b = await svc.backend.getBundle(again);
    expect((await svc.backend.listMyTrips()).length).toBe(1);
    const neha = b.members.find((m) => m.name === 'Neha');
    const aman = b.members.find((m) => m.name === 'Aman');
    const base = { title: 'Late hotel', amountMinor: 1000, category: 'stay', spentAt: new Date('2026-12-02T10:00:00+05:30').toISOString(), payerId: aman.id, method: 'equal', participantIds: [aman.id, neha.id], exact: {}, overrides: {} };
    await expect(svc.exp.saveExpense(again, base, b.members, true)).rejects.toThrow(/Neha/);
    await svc.exp.saveExpense(again, { ...base, overrides: { [neha.id]: true } }, b.members, true);
    const after = await svc.backend.getBundle(again);
    const added = after.expenses.find((e) => e.title === 'Late hotel');
    expect(added.participants.find((p) => p.memberId === neha.id).override).toBe(true);
    expect(added.participants.reduce((s, p) => s + p.shareMinor, 0)).toBe(1000);
  });

  it('detects concurrent edits with a version conflict instead of overwriting', async () => {
    const [{ trip }] = await svc.backend.listMyTrips();
    const b = await svc.backend.getBundle(trip.id);
    const e = b.expenses.find((x) => x.title === 'Scooter rental');
    const form = { id: e.id, version: e.version, title: 'Scooter rental (edited)', amountMinor: e.amountMinor, category: 'transport', spentAt: e.spentAt, payerId: e.payerId, method: 'equal', participantIds: e.participants.map((p) => p.memberId), exact: {}, overrides: {} };
    await svc.exp.saveExpense(trip.id, form, b.members, true); // first editor wins
    await expect(svc.exp.saveExpense(trip.id, { ...form, title: 'Second editor' }, b.members, true)).rejects.toThrow('CONFLICT');
  });

  it('closing a trip blocks new expenses until reopened', async () => {
    const [{ trip }] = await svc.backend.listMyTrips();
    await svc.backend.updateTrip(trip.id, { status: 'closed' });
    const b = await svc.backend.getBundle(trip.id);
    const ids = b.members.map((m) => m.id);
    const form = { title: 'x', amountMinor: 100, category: 'other', spentAt: new Date('2026-12-05T10:00:00+05:30').toISOString(), payerId: ids[0], method: 'equal', participantIds: [ids[0]], exact: {}, overrides: {} };
    await expect(svc.exp.saveExpense(trip.id, form, b.members, true)).rejects.toThrow(/closed/);
    await svc.backend.updateTrip(trip.id, { status: 'open' });
    await svc.exp.saveExpense(trip.id, form, b.members, true);
  });
});
