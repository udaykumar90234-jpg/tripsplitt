export const sortStops = (stops) => [...stops].sort((a, b) => a.position - b.position);

/** Position for a new stop placed right after `afterId` (or at the end when afterId is null). */
export function positionAfter(stops, afterId) {
  const s = sortStops(stops);
  if (!s.length) return 1;
  if (afterId == null) return s[s.length - 1].position + 1;
  const i = s.findIndex((x) => x.id === afterId);
  if (i < 0) return s[s.length - 1].position + 1;
  const next = s[i + 1];
  return next ? (s[i].position + next.position) / 2 : s[i].position + 1;
}
/** New position when moving a stop one step up (-1) or down (+1). Returns null if it cannot move. */
export function positionForMove(stops, id, dir) {
  const s = sortStops(stops);
  const i = s.findIndex((x) => x.id === id);
  if (i < 0) return null;
  if (dir < 0) {
    if (i === 0) return null;
    const p = s[i - 1];
    const pp = s[i - 2];
    return pp ? (pp.position + p.position) / 2 : p.position - 1;
  }
  if (i === s.length - 1) return null;
  const nx = s[i + 1];
  const nn = s[i + 2];
  return nn ? (nx.position + nn.position) / 2 : nx.position + 1;
}
export function stayLabel(arrivalAt, departureAt) {
  if (!arrivalAt || !departureAt) return '';
  const mins = Math.round((Date.parse(departureAt) - Date.parse(arrivalAt)) / 60000);
  if (!(mins > 0)) return '';
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  return [d && `${d}d`, h && `${h}h`, !d && m && `${m}m`].filter(Boolean).join(' ');
}
