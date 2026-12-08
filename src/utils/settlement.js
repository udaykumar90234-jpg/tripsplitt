// Deterministic debt simplification.
// Step 1: split the people into the MAXIMUM number of groups whose balances sum to zero
//         (bitmask DP, exact for up to 16 people with non-zero balances).
// Step 2: inside each group, repeatedly let the biggest debtor pay the biggest creditor.
// A group of k people needs at most k-1 payments, so the total is minimal (n - groups).

function greedy(items) {
  const cred = items.filter(([, v]) => v > 0).map(([id, v]) => ({ id, v }));
  const debt = items.filter(([, v]) => v < 0).map(([id, v]) => ({ id, v: -v }));
  const out = [];
  const order = (a, b) => b.v - a.v || (a.id < b.id ? -1 : 1);
  while (cred.length && debt.length) {
    cred.sort(order);
    debt.sort(order);
    const c = cred[0];
    const d = debt[0];
    const amount = Math.min(c.v, d.v);
    out.push({ from: d.id, to: c.id, amount });
    c.v -= amount;
    d.v -= amount;
    if (c.v === 0) cred.shift();
    if (d.v === 0) debt.shift();
  }
  return out;
}

export function simplifyDebts(netBalances) {
  const items = Object.entries(netBalances)
    .filter(([, v]) => v !== 0)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  const n = items.length;
  if (!n) return [];
  if (n > 16) return greedy(items);
  const size = 1 << n;
  const sum = new Array(size).fill(0);
  const dp = new Array(size).fill(0);
  const prev = new Array(size).fill(-1);
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask & (mask - 1)] + items[low][1];
    let best = -1;
    for (let i = 0; i < n; i++) {
      if (!(mask & (1 << i))) continue;
      const p = dp[mask ^ (1 << i)];
      if (p > best) {
        best = p;
        prev[mask] = i;
      }
    }
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }
  const seq = [];
  for (let mask = size - 1; mask > 0; mask ^= 1 << prev[mask]) seq.push(prev[mask]);
  seq.reverse();
  const groups = [];
  let cur = [];
  let run = 0;
  for (const i of seq) {
    cur.push(items[i]);
    run += items[i][1];
    if (run === 0) {
      groups.push(cur);
      cur = [];
    }
  }
  return groups
    .flatMap((g) => greedy(g))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : 1));
}

/** Applies payments to net balances; every value must come back as 0 if the plan is valid. */
export function verifySettlement(netBalances, payments) {
  const left = { ...netBalances };
  for (const p of payments) {
    left[p.from] = (left[p.from] ?? 0) + p.amount;
    left[p.to] = (left[p.to] ?? 0) - p.amount;
  }
  return Object.values(left).every((v) => v === 0);
}
