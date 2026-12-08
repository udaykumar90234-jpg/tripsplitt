// REAL BACKEND: Supabase Auth + PostgreSQL (+ Realtime). Row Level Security protects all data (see supabase/schema.sql).
import { supabase as sb } from './supabase.js';

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};
let currentName = 'Someone';
const mapUser = (u) => (u ? { id: u.id, email: u.email, name: u.user_metadata?.name || u.email.split('@')[0] } : null);

export function onAuthChange(cb) {
  sb.auth.getSession().then(({ data }) => {
    const u = mapUser(data.session?.user);
    if (u) currentName = u.name;
    cb(u);
  });
  const { data } = sb.auth.onAuthStateChange((_e, session) => {
    const u = mapUser(session?.user);
    if (u) currentName = u.name;
    cb(u);
  });
  return () => data.subscription.unsubscribe();
}
export async function signUp({ name, email, password }) {
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } });
  if (error) throw new Error(error.message);
  if (!data.session) return { needsConfirmation: true };
  return mapUser(data.user);
}
export async function signIn({ email, password }) {
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  return mapUser(data.user);
}
export const signOut = async () => {
  await sb.auth.signOut();
};
export async function updateProfile({ name }) {
  const { data, error } = await sb.auth.updateUser({ data: { name: name.trim() } });
  if (error) throw new Error(error.message);
  await sb.from('profiles').update({ name: name.trim() }).eq('id', data.user.id);
  currentName = name.trim();
}

// ---------- mappers ----------
const mapTrip = (t) => ({
  id: t.id, name: t.name, origin: t.origin, destination: t.destination, startDate: t.start_date, endDate: t.end_date,
  currency: t.currency, joinCode: t.join_code, status: t.status, isDemo: t.is_demo, createdBy: t.created_by, createdAt: t.created_at,
});
const mapMember = (m) => ({
  id: m.id, tripId: m.trip_id, userId: m.user_id, displayName: m.display_name,
  name: m.display_name || m.profiles?.name || 'Member', email: m.profiles?.email ?? null,
  role: m.role, joinedAt: m.joined_at, leftAt: m.left_at,
});
const mapStop = (s) => ({
  id: s.id, tripId: s.trip_id, name: s.name, position: s.position, arrivalAt: s.arrival_at, departureAt: s.departure_at,
  notes: s.notes || '', travelMode: s.travel_mode, lat: s.lat, lng: s.lng, updatedAt: s.updated_at,
});
const mapExpense = (e) => ({
  id: e.id, tripId: e.trip_id, title: e.title, amountMinor: Number(e.amount_minor), category: e.category, spentAt: e.spent_at,
  payerId: e.payer_member_id, splitMethod: e.split_method, isFixed: e.is_fixed, fixedKind: e.fixed_kind, notes: e.notes || '',
  createdBy: e.created_by, createdByName: e.created_by_name, version: e.version, createdAt: e.created_at, updatedAt: e.updated_at,
  participants: (e.expense_participants || []).map((p) => ({ memberId: p.member_id, shareMinor: Number(p.share_minor), override: p.admin_override })),
});
const mapActivity = (a) => ({ id: a.id, tripId: a.trip_id, actor: a.actor_name || 'Someone', text: a.text, at: a.created_at });
const SEL = '*, trip_members(*, profiles(name,email)), route_stops(*), expenses(*, expense_participants(*))';
const toBundle = (row, activity = []) => ({
  trip: mapTrip(row),
  members: row.trip_members.map(mapMember).sort((a, b) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt)),
  stops: row.route_stops.map(mapStop).sort((a, b) => a.position - b.position),
  expenses: row.expenses.map(mapExpense).sort((a, b) => Date.parse(b.spentAt) - Date.parse(a.spentAt)),
  activity,
});
const logAct = (tripId, text) => sb.from('activity_log').insert({ trip_id: tripId, actor_name: currentName, text });

// ---------- trips ----------
export async function listMyTrips() {
  const rows = must(await sb.from('trips').select(SEL).order('created_at', { ascending: false }));
  const ids = rows.map((r) => r.id);
  const acts = ids.length ? must(await sb.from('activity_log').select('*').in('trip_id', ids).order('created_at', { ascending: false }).limit(100)) : [];
  return rows.map((r) => toBundle(r, acts.filter((a) => a.trip_id === r.id).map(mapActivity).slice(0, 30)));
}
export async function getBundle(tripId) {
  const row = must(await sb.from('trips').select(SEL).eq('id', tripId).maybeSingle());
  if (!row) throw new Error('Trip not found or you are not a member.');
  const acts = must(await sb.from('activity_log').select('*').eq('trip_id', tripId).order('created_at', { ascending: false }).limit(60));
  return toBundle(row, acts.map(mapActivity));
}
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const genCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
export async function createTrip(d) {
  const { data: auth } = await sb.auth.getUser();
  const tripId = crypto.randomUUID();
  for (let attempt = 0; attempt < 5; attempt++) {
    const { error } = await sb.from('trips').insert({
      id: tripId, name: d.name.trim(), origin: d.origin.trim(), destination: d.destination.trim(), start_date: d.startDate,
      end_date: d.endDate, currency: d.currency, join_code: genCode(), is_demo: Boolean(d.isDemo), created_by: auth.user.id,
    });
    if (!error) {
      await logAct(tripId, `created the trip "${d.name.trim()}"`);
      return tripId;
    }
    if (error.code !== '23505') throw new Error(error.message); // retry only on duplicate join code
  }
  throw new Error('Could not generate a unique join code. Please try again.');
}
export async function joinTrip(code) {
  const { data, error } = await sb.rpc('join_trip', { p_code: String(code).trim() });
  if (error) throw new Error(error.message);
  return data;
}
export async function updateTrip(tripId, p) {
  const patch = {};
  const map = { name: 'name', origin: 'origin', destination: 'destination', startDate: 'start_date', endDate: 'end_date', currency: 'currency', status: 'status' };
  Object.entries(map).forEach(([k, col]) => p[k] !== undefined && (patch[col] = p[k]));
  if (!must(await sb.from('trips').update(patch).eq('id', tripId).select('id')).length) throw new Error('Only an admin can change trip settings.');
  await logAct(tripId, p.status === 'closed' ? 'closed the trip and generated the final settlement' : p.status === 'open' ? 'reopened the trip' : 'updated the trip settings');
}

// ---------- members ----------
export async function addGuest(tripId, { displayName, joinedAt }) {
  must(await sb.from('trip_members').insert({ trip_id: tripId, display_name: displayName.trim(), joined_at: joinedAt || new Date().toISOString(), role: 'member' }).select('id'));
  await logAct(tripId, `added ${displayName.trim()} to the trip`);
}
export async function updateMember(memberId, p) {
  const patch = {};
  const map = { role: 'role', displayName: 'display_name', joinedAt: 'joined_at', leftAt: 'left_at' };
  Object.entries(map).forEach(([k, col]) => p[k] !== undefined && (patch[col] = p[k]));
  const row = must(await sb.from('trip_members').update(patch).eq('id', memberId).select('trip_id').maybeSingle());
  if (!row) throw new Error('You do not have permission to change this member.');
  await logAct(row.trip_id, p.role ? `changed a member's role to ${p.role}` : p.leftAt !== undefined ? (p.leftAt ? 'marked a member as left' : 'reactivated a member') : "updated a member's dates");
}

// ---------- stops ----------
export async function saveStop(tripId, s) {
  const row = {};
  const map = { name: 'name', position: 'position', arrivalAt: 'arrival_at', departureAt: 'departure_at', notes: 'notes', travelMode: 'travel_mode', lat: 'lat', lng: 'lng' };
  Object.entries(map).forEach(([k, col]) => s[k] !== undefined && (row[col] = s[k]));
  if (s.id) {
    if (!must(await sb.from('route_stops').update(row).eq('id', s.id).select('id')).length) throw new Error('Could not update this stop. It may have been removed, or the trip is closed.');
  }
  else must(await sb.from('route_stops').insert({ trip_id: tripId, ...row }).select('id'));
  await logAct(tripId, `${s.id ? 'updated' : 'added'} the stop "${s.name ?? ''}"`.replace(' ""', ''));
}
export async function deleteStop(stopId) {
  const row = must(await sb.from('route_stops').delete().eq('id', stopId).select('trip_id,name').maybeSingle());
  if (row) await logAct(row.trip_id, `removed the stop "${row.name}"`);
}

// ---------- expenses (saved atomically by the save_expense() database function) ----------
export async function saveExpense(tripId, e) {
  const payload = {
    id: e.id || null, version: e.version ?? null, trip_id: tripId, title: e.title.trim(), amount_minor: e.amountMinor, category: e.category,
    spent_at: e.spentAt, payer_member_id: e.payerId, split_method: e.splitMethod, is_fixed: Boolean(e.isFixed), fixed_kind: e.fixedKind || '',
    notes: e.notes || '', created_by_name: currentName,
    participants: e.participants.map((p) => ({ member_id: p.memberId, share_minor: p.shareMinor, override: p.override })),
  };
  const { error } = await sb.rpc('save_expense', { p: payload });
  if (error) throw new Error(/CONFLICT/.test(error.message) ? 'CONFLICT' : error.message);
  await logAct(tripId, `${e.id ? 'edited' : 'added'} the expense "${e.title.trim()}"`);
}
export async function deleteExpense(expenseId) {
  const row = must(await sb.from('expenses').delete().eq('id', expenseId).select('trip_id,title').maybeSingle());
  if (!row) throw new Error('You do not have permission to delete this expense.');
  await logAct(row.trip_id, `deleted the expense "${row.title}"`);
}

export function subscribe(tripId, cb) {
  let timer;
  const fire = () => {
    clearTimeout(timer);
    timer = setTimeout(cb, 150);
  };
  const ch = sb.channel(`trip-${tripId}-${Math.random().toString(36).slice(2)}`);
  ['expenses', 'route_stops', 'trip_members', 'activity_log'].forEach((table) =>
    ch.on('postgres_changes', { event: '*', schema: 'public', table, filter: `trip_id=eq.${tripId}` }, fire));
  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` }, fire);
  ch.subscribe();
  return () => {
    clearTimeout(timer);
    sb.removeChannel(ch);
  };
}
