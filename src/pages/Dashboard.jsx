import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, MapPin, Wallet, Plane, CheckCircle2, Activity, Sparkles, KeyRound } from 'lucide-react';
import Button from '../components/Button.jsx';
import Loading from '../components/Loading.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { listMyTrips } from '../services/tripService.js';
import { loadDemoTrip } from '../services/demoTrip.js';
import { totalSpent, computeBalances } from '../utils/expenseCalculations.js';
import { formatMoney, formatSigned } from '../utils/money.js';
import { fmtDate, fmtDateTime } from '../utils/dateHelpers.js';
import { useToast } from '../components/Toast.jsx';

function TripCard({ b, userId }) {
  const { trip, members, expenses } = b;
  const me = members.find((m) => m.userId === userId);
  const net = me ? computeBalances(members, expenses)[me.id]?.net ?? 0 : 0;
  return (
    <Link to={`/trip/${trip.id}`} className="card group overflow-hidden !p-0 transition hover:-translate-y-1 hover:shadow-lg">
      <div className="bg-gradient-to-br from-indigo-600 via-violet-600 to-orange-500 p-4 text-white">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold">{trip.name}</h3>
          {trip.isDemo && <span className="badge bg-white/20">DEMO DATA</span>}
        </div>
        <p className="mt-1 flex items-center gap-1 text-sm text-indigo-100"><MapPin className="h-3.5 w-3.5" />{trip.origin} to {trip.destination}</p>
      </div>
      <div className="space-y-2 p-4 text-sm">
        <p className="text-slate-500">{fmtDate(trip.startDate)} - {fmtDate(trip.endDate)} - {members.length} members</p>
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-900">{formatMoney(totalSpent(expenses), trip.currency)}</span>
          <span className={`font-semibold ${net > 0 ? 'text-teal-600' : net < 0 ? 'text-rose-600' : 'text-slate-400'}`}>You: {formatSigned(net, trip.currency)}</span>
        </div>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [trips, setTrips] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => listMyTrips().then(setTrips).catch((e) => { toast.error(e.message); setTrips([]); }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  if (!trips) return <Loading full />;
  const ongoing = trips.filter((b) => b.trip.status === 'open');
  const done = trips.filter((b) => b.trip.status === 'closed');
  const totals = {};
  trips.forEach((b) => (totals[b.trip.currency] = (totals[b.trip.currency] || 0) + totalSpent(b.expenses)));
  const activities = trips.flatMap((b) => b.activity.map((a) => ({ ...a, trip: b.trip.name }))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 8);
  const recent = trips.flatMap((b) => b.expenses.map((e) => ({ ...e, trip: b.trip }))).sort((a, b) => Date.parse(b.spentAt) - Date.parse(a.spentAt)).slice(0, 5);
  const demoTrip = trips.find((b) => b.trip.isDemo);
  const addDemo = async () => {
    if (demoTrip) return nav(`/trip/${demoTrip.trip.id}`);
    setBusy(true);
    try { nav(`/trip/${await loadDemoTrip()}`); } catch (e) { toast.error(e.message); setBusy(false); }
  };
  const join = (e) => { e.preventDefault(); if (code.trim().length !== 6) return toast.error('A join code has exactly 6 characters.'); nav(`/join/${code.trim().toUpperCase()}`); };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div><h1 className="text-3xl font-extrabold text-navy-900">Welcome back, <span className="grad-text">{user.name.split(' ')[0]}</span></h1><p className="text-slate-500">Here is what is happening with your trips.</p></div>
        <Link to="/trips/new"><Button variant="accent" icon={Plus}>Create new trip</Button></Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[[Plane, 'Ongoing trips', ongoing.length, 'from-indigo-500 to-violet-500'], [CheckCircle2, 'Completed trips', done.length, 'from-teal-500 to-emerald-500'],
          [Wallet, 'Total expenditure', Object.keys(totals).length ? Object.entries(totals).map(([c, v]) => formatMoney(v, c)).join(' + ') : formatMoney(0), 'from-orange-500 to-rose-500'],
          [MapPin, 'All trips', trips.length, 'from-sky-500 to-indigo-500']].map(([I, l, v, c]) => (
          <div key={l} className="card flex items-center gap-4">
            <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white ${c}`}><I className="h-6 w-6" /></span>
            <div className="min-w-0"><p className="text-xs font-semibold text-slate-500">{l}</p><p className="truncate text-xl font-extrabold text-slate-900">{v}</p></div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <form onSubmit={join} className="card flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1"><label className="label" htmlFor="jc"><KeyRound className="mr-1 inline h-3.5 w-3.5" />Join a trip with a code</label><input id="jc" className="input uppercase tracking-widest" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC123" /></div>
          <Button type="submit" variant="secondary">Join</Button>
        </form>
        <div className="card flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50 to-orange-50">
          <div><p className="font-bold text-slate-900">Rajasthan sample trip</p><p className="text-sm text-slate-600">Official demo scenario with sample data.</p></div>
          <Button variant="accent" icon={Sparkles} loading={busy} onClick={addDemo}>{demoTrip ? 'Open demo' : 'Load demo'}</Button>
        </div>
      </div>

      {trips.length === 0 ? (
        <EmptyState icon={MapPin} title="No trips yet" text="Create your first trip, join one with a code, or load the Rajasthan sample trip above." />
      ) : (
        <>
          <section><h2 className="mb-3 text-xl font-bold">Ongoing trips</h2>{ongoing.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{ongoing.map((b) => <TripCard key={b.trip.id} b={b} userId={user.id} />)}</div> : <p className="text-sm text-slate-500">No ongoing trips.</p>}</section>
          <section><h2 className="mb-3 text-xl font-bold">Completed trips</h2>{done.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{done.map((b) => <TripCard key={b.trip.id} b={b} userId={user.id} />)}</div> : <p className="text-sm text-slate-500">No completed trips yet. Closed trips appear here.</p>}</section>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card"><h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Wallet className="h-5 w-5 text-indigo-500" />Quick expense overview</h2>
          {recent.length ? <ul className="divide-y divide-slate-100">{recent.map((e) => <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><div className="min-w-0"><p className="truncate font-semibold">{e.title}</p><p className="text-xs text-slate-500">{e.trip.name} - {fmtDate(e.spentAt)}</p></div><span className="font-bold">{formatMoney(e.amountMinor, e.trip.currency)}</span></li>)}</ul> : <p className="text-sm text-slate-500">No expenses yet.</p>}
        </section>
        <section className="card"><h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Activity className="h-5 w-5 text-orange-500" />Recent activity</h2>
          {activities.length ? <ul className="space-y-2.5">{activities.map((a) => <li key={a.id} className="text-sm"><span className="font-semibold">{a.actor}</span> {a.text} <span className="text-xs text-slate-400">in {a.trip} - {fmtDateTime(a.at)}</span></li>)}</ul> : <p className="text-sm text-slate-500">Nothing yet.</p>}
        </section>
      </div>
    </div>
  );
}
