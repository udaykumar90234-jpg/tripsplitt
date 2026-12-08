import { useState } from 'react';
import { Link, Outlet, useOutletContext, useParams } from 'react-router-dom';
import { Copy, Link2, Settings, MapPin, Lock, ArrowRight, Activity } from 'lucide-react';
import Sidebar from '../components/Sidebar.jsx';
import Loading from '../components/Loading.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import Avatar from '../components/Avatar.jsx';
import { useToast } from '../components/Toast.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { useTripData } from '../hooks/useTrip.js';
import { updateTrip } from '../services/tripService.js';
import { CURRENCIES } from '../utils/constants.js';
import { computeBalances, totalSpent } from '../utils/expenseCalculations.js';
import { formatMoney, formatSigned } from '../utils/money.js';
import { fmtDate, fmtDateTime } from '../utils/dateHelpers.js';

/** Layout for every /trip/:id page. It loads the trip once and hands it to the child pages. */
export default function TripDetails() {
  const { tripId } = useParams();
  const { user } = useAuth();
  const data = useTripData(tripId);
  if (data.loading && !data.trip) return <Loading full text="Loading trip..." />;
  if (data.error) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold">Trip not available</h1>
        <p className="mt-2 text-slate-500">{data.error}</p>
        <Link to="/dashboard" className="mt-6 inline-block"><Button>Back to dashboard</Button></Link>
      </div>
    );
  }
  const myMember = data.members.find((m) => m.userId === user.id);
  const ctx = { ...data, myMember, isAdmin: myMember?.role === 'admin', isOpen: data.trip.status === 'open', currency: data.trip.currency };
  const { trip } = data;
  return (
    <div className="mx-auto max-w-7xl gap-6 px-4 py-6 md:flex">
      <Sidebar tripId={trip.id} />
      <div className="min-w-0 flex-1 space-y-5">
        <div className="rounded-3xl bg-gradient-to-br from-navy-900 via-indigo-800 to-violet-700 p-5 text-white shadow-lg">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{trip.name}</h1>
            <span className={`badge ${trip.status === 'open' ? 'bg-teal-400/20 text-teal-200' : 'bg-orange-400/20 text-orange-200'}`}>{trip.status === 'open' ? 'Ongoing' : <><Lock className="h-3 w-3" /> Closed</>}</span>
            {trip.isDemo && <span className="badge bg-white/20">DEMO DATA</span>}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-indigo-100"><span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{trip.origin} to {trip.destination}</span><span>{fmtDate(trip.startDate)} - {fmtDate(trip.endDate)}</span><span>{trip.currency}</span></p>
        </div>
        <Outlet context={ctx} />
      </div>
    </div>
  );
}

export function useTrip() {
  return useOutletContext();
}

export function TripOverview() {
  const { trip, members, stops, expenses, activity, myMember, isAdmin, reload } = useTrip();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const bal = computeBalances(members, expenses);
  const link = `${window.location.origin}/join/${trip.joinCode}`;
  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); toast.success(msg); } catch { toast.error('Copy failed. Please select and copy it manually.'); }
  };
  const openEdit = () => { setF({ name: trip.name, origin: trip.origin, destination: trip.destination, startDate: trip.startDate, endDate: trip.endDate, currency: trip.currency }); setEditing(true); };
  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.origin.trim() || !f.destination.trim()) return toast.error('Name, origin and destination are required.');
    if (f.endDate < f.startDate) return toast.error('The end date cannot be before the start date.');
    setBusy(true);
    try { await updateTrip(trip.id, f); toast.success('Trip settings saved.'); setEditing(false); reload(); } catch (ex) { toast.error(ex.message); } finally { setBusy(false); }
  };
  const mine = myMember ? bal[myMember.id] : null;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="text-xs font-semibold text-slate-500">Total trip cost</p><p className="text-2xl font-extrabold">{formatMoney(totalSpent(expenses), trip.currency)}</p><p className="text-xs text-slate-400">{expenses.length} expenses</p></div>
        <div className="card"><p className="text-xs font-semibold text-slate-500">Your balance</p><p className={`text-2xl font-extrabold ${mine?.net > 0 ? 'text-teal-600' : mine?.net < 0 ? 'text-rose-600' : ''}`}>{formatSigned(mine?.net ?? 0, trip.currency)}</p><p className="text-xs text-slate-400">{mine?.net > 0 ? 'You should receive' : mine?.net < 0 ? 'You owe' : 'All square'}</p></div>
        <div className="card"><p className="text-xs font-semibold text-slate-500">Members / stops</p><p className="text-2xl font-extrabold">{members.length} / {stops.length}</p></div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-bold">Invite friends</h2><p className="text-sm text-slate-500">Anyone with the code can join, even while the trip is ongoing.</p></div>
          {isAdmin && <Button variant="secondary" size="sm" icon={Settings} onClick={openEdit}>Trip settings</Button>}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="rounded-xl bg-indigo-50 px-5 py-2.5 text-2xl font-extrabold tracking-[0.3em] text-indigo-700">{trip.joinCode}</span>
          <Button variant="secondary" size="sm" icon={Copy} onClick={() => copy(trip.joinCode, 'Join code copied.')}>Copy code</Button>
          <Button variant="secondary" size="sm" icon={Link2} onClick={() => copy(link, 'Invitation link copied.')}>Copy invite link</Button>
        </div>
        <p className="mt-2 break-all text-xs text-slate-400">{link}</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Route</h2><Link to="route" className="text-sm font-semibold text-indigo-600">Open planner <ArrowRight className="inline h-3.5 w-3.5" /></Link></div>
          {stops.length ? <div className="flex flex-wrap items-center gap-1.5">{stops.map((s, i) => <span key={s.id} className="flex items-center gap-1.5"><span className="badge bg-indigo-50 text-indigo-700">{s.name}</span>{i < stops.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-slate-300" />}</span>)}</div> : <p className="text-sm text-slate-500">No stops yet. Open the route planner to add some.</p>}
        </div>
        <div className="card">
          <h2 className="mb-3 font-bold">Members</h2>
          <div className="flex flex-wrap gap-3">{members.map((m) => <span key={m.id} className="flex items-center gap-2 text-sm font-semibold"><Avatar name={m.name} size="sm" />{m.name}{m.leftAt && <span className="badge bg-slate-100 text-slate-500">left</span>}</span>)}</div>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Activity className="h-5 w-5 text-orange-500" />Activity timeline</h2>
        {activity.length ? <ul className="space-y-2.5 border-l-2 border-indigo-100 pl-4">{activity.slice(0, 12).map((a) => <li key={a.id} className="text-sm"><span className="font-semibold">{a.actor}</span> {a.text}<span className="ml-2 text-xs text-slate-400">{fmtDateTime(a.at)}</span></li>)}</ul> : <p className="text-sm text-slate-500">No activity yet.</p>}
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Trip settings">
        {f && (
          <form onSubmit={save} className="space-y-3">
            <div><label className="label" htmlFor="s-name">Trip name</label><input id="s-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="s-o">Origin</label><input id="s-o" className="input" value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })} /></div>
              <div><label className="label" htmlFor="s-d">Destination</label><input id="s-d" className="input" value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })} /></div>
              <div><label className="label" htmlFor="s-s">Start</label><input id="s-s" type="date" className="input" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></div>
              <div><label className="label" htmlFor="s-e">End</label><input id="s-e" type="date" className="input" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></div>
            </div>
            <div><label className="label" htmlFor="s-c">Currency</label><select id="s-c" className="input" disabled={expenses.length > 0} value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select>{expenses.length > 0 && <p className="mt-1 text-xs text-slate-400">Locked because expenses exist.</p>}</div>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
