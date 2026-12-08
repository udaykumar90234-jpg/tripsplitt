// LOCAL DEMO BACKEND: everything is stored in this browser's localStorage.
// It is NOT a shared database. Two browsers/devices will NOT see each other's data.
// (Two tabs of the same browser do sync, so you can test collaboration logic locally.)
// Login sessions are per-tab (sessionStorage) so you can sign in as two different users in two tabs.
const KEY = 'tripsplit_demo_v1';
const SKEY = 'tripsplit_demo_session';
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('tripsplit_demo') : null;
bc?.unref?.();
const changeListeners = new Set();
const authListeners = new Set();
if (bc) bc.onmessage = () => changeListeners.forEach((f) => f());

const empty = () => ({ users: [], trips: [], members: [], stops: [], expenses: [], activity: [] });
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || empty();
  } catch {
    return empty();
  }
};
const write = (d) => {
  localStorage.setItem(KEY, JSON.stringify(d));
  bc?.postMessage(1);
  changeListeners.forEach((f) => f());
};
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const sessionId = () => sessionStorage.getItem(SKEY);
const me = (d) => {
  const u = d.users.find((x) => x.id === sessionId());
  return u ? { id: u.id, name: u.name, email: u.email } : null;
};
const hashPw = async (pw, salt) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pw}`));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
};
const emitAuth = () => authListeners.forEach((f) => f());

// ---------- auth ----------
export function onAuthChange(cb) {
  const f = () => cb(me(read()));
  authListeners.add(f);
  f();
  return () => authListeners.delete(f);
}
export async function signUp({ name, email, password }) {
  const d = read();
  const mail = email.trim().toLowerCase();
  if (d.users.some((u) => u.email === mail)) throw new Error('An account with this email already exists.');
  const salt = id();
  const u = { id: id(), name: name.trim(), email: mail, salt, hash: await hashPw(password, salt) }; // demo mode only: salted hash, never the plain password
  d.users.push(u);
  write(d);
  sessionStorage.setItem(SKEY, u.id);
  emitAuth();
  return me(read());
}
export async function signIn({ email, password }) {
  const d = read();
  const u = d.users.find((x) => x.email === email.trim().toLowerCase());
  if (!u || u.hash !== (await hashPw(password, u.salt))) throw new Error('Invalid email or password.');
  sessionStorage.setItem(SKEY, u.id);
  emitAuth();
  return me(d);
}
export async function signOut() {
  sessionStorage.removeItem(SKEY);
  emitAuth();
}
export async function updateProfile({ name }) {
  const d = read();
  const u = d.users.find((x) => x.id === sessionId());
  if (!u) throw new Error('Please log in.');
  u.name = name.trim();
  write(d);
  emitAuth();
}

// ---------- helpers ----------
const requireUser = (d) => {
  const u = me(d);
  if (!u) throw new Error('Please log in.');
  return u;
};
const memberOf = (d, tripId, uid) => d.members.find((m) => m.tripId === tripId && m.userId === uid);
const resolveMember = (d, m) => {
  const u = d.users.find((x) => x.id === m.userId);
  return { ...m, name: m.displayName || u?.name || 'Member', email: u?.email || null };
};
const log = (d, tripId, text) => d.activity.push({ id: id(), tripId, actor: me(d)?.name || 'Someone', text, at: now() });
function ctx(d, tripId, { admin = false, open = false } = {}) {
  const u = requireUser(d);
  const trip = d.trips.find((t) => t.id === tripId);
  const m = trip && memberOf(d, tripId, u.id);
  if (!trip || !m) throw new Error('Trip not found or you are not a member.');
  if (admin && m.role !== 'admin') throw new Error('Only an admin can do this.');
  if (open && trip.status === 'closed') throw new Error('This trip is closed. An admin must reopen it first.');
  return { u, trip, m };
}
const bundle = (d, t) => ({
  trip: t,
  members: d.members.filter((m) => m.tripId === t.id).map((m) => resolveMember(d, m)).sort((a, b) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt)),
  stops: d.stops.filter((s) => s.tripId === t.id).sort((a, b) => a.position - b.position),
  expenses: d.expenses.filter((e) => e.tripId === t.id).sort((a, b) => Date.parse(b.spentAt) - Date.parse(a.spentAt)),
  activity: d.activity.filter((a) => a.tripId === t.id).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 60),
});
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = (d) => {
  for (;;) {
    const c = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
    if (!d.trips.some((t) => t.joinCode === c)) return c;
  }
};
const pick = (target, src, fields) => fields.forEach((f) => src[f] !== undefined && (target[f] = src[f]));

// ---------- trips ----------
export async function listMyTrips() {
  const d = read();
  const u = requireUser(d);
  return d.trips
    .filter((t) => memberOf(d, t.id, u.id))
    .map((t) => bundle(d, t))
    .sort((a, b) => Date.parse(b.trip.createdAt) - Date.parse(a.trip.createdAt));
}
export async function getBundle(tripId) {
  const d = read();
  const { trip } = ctx(d, tripId);
  return bundle(d, trip);
}
export async function createTrip(data) {
  const d = read();
  const u = requireUser(d);
  const trip = {
    id: id(), name: data.name.trim(), origin: data.origin.trim(), destination: data.destination.trim(),
    startDate: data.startDate, endDate: data.endDate, currency: data.currency, joinCode: newCode(d),
    status: 'open', isDemo: Boolean(data.isDemo), createdBy: u.id, createdAt: now(),
  };
  d.trips.push(trip);
  d.members.push({ id: id(), tripId: trip.id, userId: u.id, displayName: null, role: 'admin', joinedAt: now(), leftAt: null });
  log(d, trip.id, `created the trip "${trip.name}"`);
  write(d);
  return trip.id;
}
export async function joinTrip(code) {
  const d = read();
  const u = requireUser(d);
  const trip = d.trips.find((t) => t.joinCode === String(code).trim().toUpperCase());
  if (!trip) throw new Error('Invalid join code. Check the code and try again.');
  if (memberOf(d, trip.id, u.id)) return trip.id;
  if (trip.status === 'closed') throw new Error('This trip is closed, so new members cannot join.');
  d.members.push({ id: id(), tripId: trip.id, userId: u.id, displayName: null, role: 'member', joinedAt: now(), leftAt: null });
  log(d, trip.id, 'joined the trip');
  write(d);
  return trip.id;
}
export async function updateTrip(tripId, patch) {
  const d = read();
  const { trip } = ctx(d, tripId, { admin: true });
  if (patch.currency && patch.currency !== trip.currency && d.expenses.some((e) => e.tripId === tripId)) {
    throw new Error('The currency cannot be changed after expenses exist.');
  }
  const wasStatus = trip.status;
  pick(trip, patch, ['name', 'origin', 'destination', 'startDate', 'endDate', 'currency', 'status']);
  if (patch.status && patch.status !== wasStatus) log(d, tripId, patch.status === 'closed' ? 'closed the trip and generated the final settlement' : 'reopened the trip');
  else log(d, tripId, 'updated the trip settings');
  write(d);
}

// ---------- members ----------
export async function addGuest(tripId, { displayName, joinedAt }) {
  const d = read();
  ctx(d, tripId, { admin: true });
  d.members.push({ id: id(), tripId, userId: null, displayName: displayName.trim(), role: 'member', joinedAt: joinedAt || now(), leftAt: null });
  log(d, tripId, `added ${displayName.trim()} to the trip`);
  write(d);
}
export async function updateMember(memberId, patch) {
  const d = read();
  const m = d.members.find((x) => x.id === memberId);
  if (!m) throw new Error('Member not found.');
  ctx(d, m.tripId, { admin: true });
  const next = { ...m, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
  if (next.leftAt && Date.parse(next.leftAt) < Date.parse(next.joinedAt)) throw new Error('The exit time cannot be before the joining time.');
  const otherActiveAdmin = d.members.some((x) => x.tripId === m.tripId && x.id !== m.id && x.role === 'admin' && !x.leftAt);
  if (m.role === 'admin' && !otherActiveAdmin && (next.role !== 'admin' || next.leftAt)) throw new Error('A trip needs at least one active admin.');
  Object.assign(m, next);
  const name = resolveMember(d, m).name;
  if (patch.role) log(d, m.tripId, `${patch.role === 'admin' ? 'promoted' : 'changed'} ${name} to ${patch.role}`);
  else if (patch.leftAt !== undefined) log(d, m.tripId, patch.leftAt ? `marked ${name} as left the trip` : `reactivated ${name}`);
  else log(d, m.tripId, `updated ${name}'s membership`);
  write(d);
}

// ---------- route stops ----------
const STOP_FIELDS = ['name', 'position', 'arrivalAt', 'departureAt', 'notes', 'travelMode', 'lat', 'lng'];
export async function saveStop(tripId, stop) {
  const d = read();
  ctx(d, tripId, { open: true });
  if (stop.id) {
    const s = d.stops.find((x) => x.id === stop.id && x.tripId === tripId);
    if (!s) throw new Error('This stop was deleted by someone else.');
    pick(s, stop, STOP_FIELDS); // field-level merge: untouched fields keep other people's changes
    s.updatedAt = now();
    log(d, tripId, `updated the stop "${s.name}"`);
  } else {
    const s = { id: id(), tripId, name: '', position: 1, arrivalAt: null, departureAt: null, notes: '', travelMode: 'car', lat: null, lng: null, updatedAt: now() };
    pick(s, stop, STOP_FIELDS);
    d.stops.push(s);
    log(d, tripId, `added the stop "${s.name}"`);
  }
  write(d);
}
export async function deleteStop(stopId) {
  const d = read();
  const s = d.stops.find((x) => x.id === stopId);
  if (!s) return;
  ctx(d, s.tripId, { open: true });
  d.stops = d.stops.filter((x) => x.id !== stopId);
  log(d, s.tripId, `removed the stop "${s.name}"`);
  write(d);
}

// ---------- expenses ----------
const EXP_FIELDS = ['title', 'amountMinor', 'category', 'spentAt', 'payerId', 'splitMethod', 'isFixed', 'fixedKind', 'notes', 'participants'];
export async function saveExpense(tripId, exp) {
  const d = read();
  const { u, m } = ctx(d, tripId, { open: true });
  if (exp.id) {
    const e = d.expenses.find((x) => x.id === exp.id && x.tripId === tripId);
    if (!e) throw new Error('This expense was deleted by someone else.');
    if (e.createdBy !== u.id && m.role !== 'admin') throw new Error('Only the person who added this expense or an admin can edit it.');
    if (e.version !== exp.version) throw new Error('CONFLICT');
    pick(e, exp, EXP_FIELDS);
    e.version += 1;
    e.updatedAt = now();
    log(d, tripId, `edited the expense "${e.title}"`);
  } else {
    const e = { id: id(), tripId, createdBy: u.id, createdByName: u.name, version: 1, createdAt: now(), updatedAt: now() };
    pick(e, exp, EXP_FIELDS);
    d.expenses.push(e);
    log(d, tripId, `added the expense "${e.title}"`);
  }
  write(d);
}
export async function deleteExpense(expenseId) {
  const d = read();
  const e = d.expenses.find((x) => x.id === expenseId);
  if (!e) return;
  const { u, m } = ctx(d, e.tripId, { open: true });
  if (e.createdBy !== u.id && m.role !== 'admin') throw new Error('Only the person who added this expense or an admin can delete it.');
  d.expenses = d.expenses.filter((x) => x.id !== expenseId);
  log(d, e.tripId, `deleted the expense "${e.title}"`);
  write(d);
}

export function subscribe(tripId, cb) {
  changeListeners.add(cb);
  const onStorage = (ev) => ev.key === KEY && cb();
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    changeListeners.delete(cb);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}
export function resetDemoData() {
  localStorage.removeItem(KEY);
  changeListeners.forEach((f) => f());
}
