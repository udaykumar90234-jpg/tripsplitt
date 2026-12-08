import { splitEqual } from './splitExpenses.js';
import { dayKey } from './dateHelpers.js';

const ts = (v) => Date.parse(v);

/** A member is eligible for an expense if the expense time is within [joinedAt, leftAt]. */
export function isEligible(member, atIso) {
  const t = ts(atIso);
  if (Number.isNaN(t)) return false;
  if (t < ts(member.joinedAt)) return false;
  if (member.leftAt && t > ts(member.leftAt)) return false;
  return true;
}
export function eligibilityReason(member, atIso) {
  const t = ts(atIso);
  if (t < ts(member.joinedAt)) return 'joined later';
  if (member.leftAt && t > ts(member.leftAt)) return 'already left';
  return null;
}
export const eligibleMembers = (members, atIso) => members.filter((m) => isEligible(m, atIso));

/**
 * Validates an expense and computes the shares (integer minor units).
 * input: { title, amountMinor, spentAt, payerId, method: 'equal'|'exact', participantIds, exact: {id: minor}, overrides: {id: bool} }
 * Returns { ok, errors, participants: [{memberId, shareMinor, override}], diff }
 */
export function validateExpense(input, members, isAdmin = false) {
  const { title, amountMinor, spentAt, payerId, method, participantIds = [], exact = {}, overrides = {} } = input;
  const errors = [];
  let diff = 0;
  if (!title || !title.trim()) errors.push('Enter an expense title.');
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) errors.push('Enter a valid amount greater than zero.');
  const dateOk = Boolean(spentAt) && !Number.isNaN(ts(spentAt));
  if (!dateOk) errors.push('Choose a valid date and time.');
  const byId = new Map(members.map((m) => [m.id, m]));
  if (!byId.has(payerId)) errors.push('Choose who paid.');
  const ids = [...new Set(participantIds)];
  if (!ids.length) errors.push('Select at least one person sharing this expense.');

  let shares = {};
  if (Number.isInteger(amountMinor) && amountMinor > 0 && ids.length) {
    if (method === 'exact') {
      let bad = false;
      let sum = 0;
      for (const id of ids) {
        const v = exact[id];
        if (!Number.isInteger(v) || v <= 0) bad = true;
        else {
          shares[id] = v;
          sum += v;
        }
      }
      diff = amountMinor - sum;
      if (bad) errors.push('Enter a valid exact amount (more than zero) for every selected person.');
      else if (sum !== amountMinor) errors.push('Exact amounts must add up to exactly the expense total.');
    } else {
      shares = splitEqual(amountMinor, ids);
    }
  }
  const participants = [];
  for (const id of ids) {
    const m = byId.get(id);
    if (!m) {
      errors.push('A selected person is not a member of this trip.');
      continue;
    }
    let override = false;
    if (dateOk && !isEligible(m, spentAt)) {
      if (!overrides[id]) errors.push(`${m.name} was not on the trip at that time (${eligibilityReason(m, spentAt)}). An admin can include them explicitly.`);
      else if (!isAdmin) errors.push('Only an admin can include a member outside their time on the trip.');
      else override = true;
    }
    participants.push({ memberId: id, shareMinor: shares[id] ?? 0, override });
  }
  return { ok: errors.length === 0, errors, participants, diff };
}

/** paid / consumed / net (net = paid - consumed; positive = should receive). */
export function computeBalances(members, expenses) {
  const r = {};
  members.forEach((m) => (r[m.id] = { paid: 0, consumed: 0, net: 0 }));
  for (const e of expenses) {
    if (r[e.payerId]) r[e.payerId].paid += e.amountMinor;
    for (const p of e.participants) if (r[p.memberId]) r[p.memberId].consumed += p.shareMinor;
  }
  Object.values(r).forEach((x) => (x.net = x.paid - x.consumed));
  return r;
}
export const netMap = (balances) => Object.fromEntries(Object.entries(balances).map(([id, b]) => [id, b.net]));
export const totalSpent = (expenses) => expenses.reduce((a, e) => a + e.amountMinor, 0);
export function categoryTotals(expenses) {
  const r = {};
  expenses.forEach((e) => (r[e.category] = (r[e.category] || 0) + e.amountMinor));
  return r;
}
export function dailyTotals(expenses) {
  const r = {};
  expenses.forEach((e) => {
    const k = dayKey(e.spentAt);
    r[k] = (r[k] || 0) + e.amountMinor;
  });
  return r;
}
