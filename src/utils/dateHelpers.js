const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const midnight = (key) => new Date(`${key}T00:00:00`).getTime();
export const dayNumber = (tripStart, iso) => Math.round((midnight(dayKey(iso)) - midnight(String(tripStart).slice(0, 10))) / 86400000) + 1;
export function eachDay(startKey, endKey) {
  const out = [];
  for (let t = midnight(startKey); t <= midnight(endKey) && out.length < 400; t += 86400000) out.push(dayKey(new Date(t + 3600000).toISOString()));
  return out;
}
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
export const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (s) => (s ? new Date(s).toISOString() : null);
export const nowIso = () => new Date().toISOString();
