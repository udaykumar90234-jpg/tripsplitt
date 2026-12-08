// Deterministic splitting in integer minor units. The shares ALWAYS add up to the total.

/** Equal split. Leftover minor units go to the first people in sorted-id order, one each. */
export function splitEqual(totalMinor, memberIds) {
  const ids = [...new Set(memberIds)].sort();
  if (!ids.length) return {};
  const base = Math.floor(totalMinor / ids.length);
  const remainder = totalMinor - base * ids.length;
  const out = {};
  ids.forEach((id, i) => {
    out[id] = base + (i < remainder ? 1 : 0);
  });
  return out;
}

/** Exact split check: every amount must be a positive integer and the sum must equal the total. */
export function checkExactSplit(totalMinor, amounts) {
  const values = Object.values(amounts);
  const valid = values.length > 0 && values.every((v) => Number.isInteger(v) && v > 0);
  const sum = values.reduce((a, b) => a + (Number.isInteger(b) ? b : 0), 0);
  return { ok: valid && sum === totalMinor, sum, diff: totalMinor - sum };
}
