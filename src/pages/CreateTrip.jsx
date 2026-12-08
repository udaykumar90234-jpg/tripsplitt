import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/Button.jsx';
import { createTrip } from '../services/tripService.js';
import { CURRENCIES } from '../utils/constants.js';
import { useToast } from '../components/Toast.jsx';

export default function CreateTrip() {
  const nav = useNavigate();
  const toast = useToast();
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ name: '', origin: '', destination: '', startDate: today, endDate: today, currency: 'INR' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (f.name.trim().length < 2) return setErr('Please enter a trip name.');
    if (!f.origin.trim() || !f.destination.trim()) return setErr('Please enter both the origin and the destination.');
    if (!f.startDate || !f.endDate || f.endDate < f.startDate) return setErr('The end date cannot be before the start date.');
    setBusy(true);
    try {
      const id = await createTrip(f);
      toast.success('Trip created! Share the join code with your friends.');
      nav(`/trip/${id}`);
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  };
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-extrabold text-navy-900">Create a new trip</h1>
      <p className="mb-6 mt-1 text-slate-500">You will be the trip admin. You can invite friends right after.</p>
      <form onSubmit={submit} className="card space-y-4" noValidate>
        <div><label className="label" htmlFor="t-name">Trip name</label><input id="t-name" className="input" value={f.name} onChange={set('name')} placeholder="Rajasthan Trip" maxLength={120} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="t-origin">Origin</label><input id="t-origin" className="input" value={f.origin} onChange={set('origin')} placeholder="Delhi" /></div>
          <div><label className="label" htmlFor="t-dest">Destination</label><input id="t-dest" className="input" value={f.destination} onChange={set('destination')} placeholder="Udaipur" /></div>
          <div><label className="label" htmlFor="t-start">Start date</label><input id="t-start" type="date" className="input" value={f.startDate} onChange={set('startDate')} /></div>
          <div><label className="label" htmlFor="t-end">End date</label><input id="t-end" type="date" className="input" value={f.endDate} min={f.startDate} onChange={set('endDate')} /></div>
        </div>
        <div><label className="label" htmlFor="t-cur">Base currency</label>
          <select id="t-cur" className="input" value={f.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</select>
        </div>
        {err && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{err}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => nav(-1)}>Cancel</Button><Button type="submit" loading={busy}>Create trip</Button></div>
      </form>
    </div>
  );
}
