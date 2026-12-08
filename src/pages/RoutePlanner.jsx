import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, CornerDownRight, MapPinOff, Lock } from 'lucide-react';
import { useTrip } from './TripDetails.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RouteMap from '../components/RouteMap.jsx';
import { MODE_ICONS } from '../components/iconMaps.js';
import { useToast } from '../components/Toast.jsx';
import { saveStop, deleteStop } from '../services/tripService.js';
import { geocode } from '../services/geocode.js';
import { TRAVEL_MODES, modeLabel } from '../utils/constants.js';
import { positionAfter, positionForMove, stayLabel } from '../utils/route.js';
import { fmtDateTime, fromLocalInput, toLocalInput } from '../utils/dateHelpers.js';

const blank = { name: '', arrivalAt: '', departureAt: '', notes: '', travelMode: 'car' };

export default function RoutePlanner() {
  const { trip, stops, isOpen, reload } = useTrip();
  const toast = useToast();
  const [form, setForm] = useState(null); // {id?, afterId, ...fields}
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); await reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  const openAdd = (afterId) => setForm({ ...blank, afterId, arrivalAt: '', departureAt: '' });
  const openEdit = (s) => setForm({ id: s.id, name: s.name, arrivalAt: toLocalInput(s.arrivalAt), departureAt: toLocalInput(s.departureAt), notes: s.notes || '', travelMode: s.travelMode });
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Please enter a place name.');
    const arr = fromLocalInput(form.arrivalAt);
    const dep = fromLocalInput(form.departureAt);
    if (arr && dep && Date.parse(dep) < Date.parse(arr)) return toast.error('Departure cannot be before arrival.');
    await run(async () => {
      const existing = stops.find((s) => s.id === form.id);
      const nameChanged = !existing || existing.name.trim().toLowerCase() !== form.name.trim().toLowerCase();
      const coords = nameChanged ? await geocode(form.name.trim()) : {};
      const base = { name: form.name.trim(), arrivalAt: arr, departureAt: dep, notes: form.notes.trim(), travelMode: form.travelMode, ...coords };
      if (form.id) await saveStop(trip.id, { id: form.id, ...base });
      else await saveStop(trip.id, { ...base, position: positionAfter(stops, form.afterId) });
      setForm(null);
    }, form.id ? 'Stop updated.' : 'Stop added. Everyone can see it.');
  };
  const move = (s, dir) => {
    const pos = positionForMove(stops, s.id, dir);
    if (pos != null) run(() => saveStop(trip.id, { id: s.id, position: pos }), 'Route reordered.');
  };
  const setMode = (s, mode) => run(() => saveStop(trip.id, { id: s.id, travelMode: mode }), `Travel mode set to ${modeLabel(mode)}.`);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-bold">Route planner</h2><p className="text-sm text-slate-500">Shared with all members. Changes appear for everyone.</p></div>
        {isOpen ? <Button icon={Plus} onClick={() => openAdd(null)}>Add stop at end</Button> : <span className="badge bg-orange-50 text-orange-700"><Lock className="h-3 w-3" /> Trip closed: reopen it to edit the route</span>}
      </div>
      <div className="grid gap-5 xl:grid-cols-2">
        <div>
          {stops.length === 0 ? (
            <EmptyState title="No stops yet" text="Start with your origin, then add every place you will visit."><Button icon={Plus} onClick={() => openAdd(null)} disabled={!isOpen}>Add first stop</Button></EmptyState>
          ) : (
            <ol>
              {stops.map((s, i) => {
                const Mode = MODE_ICONS[s.travelMode] || MODE_ICONS.car;
                return (
                  <li key={s.id}>
                    {i > 0 && (
                      <div className="ml-4 flex items-center gap-3 border-l-2 border-dashed border-indigo-200 py-2 pl-6">
                        <Mode className="h-4 w-4 text-indigo-500" />
                        <label className="sr-only" htmlFor={`m-${s.id}`}>Travel mode to {s.name}</label>
                        <select id={`m-${s.id}`} disabled={!isOpen || busy} value={s.travelMode} onChange={(e) => setMode(s, e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600">
                          {TRAVEL_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                        </select>
                        {isOpen && <button onClick={() => openAdd(stops[i - 1].id)} className="ml-auto flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"><CornerDownRight className="h-3.5 w-3.5" />Insert stop here</button>}
                      </div>
                    )}
                    <div className="card flex gap-3 !p-4">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold">{s.name}</h3>{s.lat == null && <span title="No map location found" className="text-slate-300"><MapPinOff className="h-4 w-4" /></span>}{i === 0 && <span className="badge bg-teal-50 text-teal-700">Origin</span>}{i === stops.length - 1 && i > 0 && <span className="badge bg-orange-50 text-orange-700">Destination</span>}</div>
                        <p className="mt-0.5 text-xs text-slate-500">{s.arrivalAt ? `Arrive ${fmtDateTime(s.arrivalAt)}` : ''}{s.arrivalAt && s.departureAt ? ' - ' : ''}{s.departureAt ? `Depart ${fmtDateTime(s.departureAt)}` : ''}{stayLabel(s.arrivalAt, s.departureAt) ? ` - stay ${stayLabel(s.arrivalAt, s.departureAt)}` : ''}</p>
                        {s.notes && <p className="mt-1 text-sm text-slate-600">{s.notes}</p>}
                      </div>
                      {isOpen && (
                        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                          <button aria-label={`Move ${s.name} up`} disabled={i === 0 || busy} onClick={() => move(s, -1)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                          <button aria-label={`Move ${s.name} down`} disabled={i === stops.length - 1 || busy} onClick={() => move(s, 1)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                          <button aria-label={`Edit ${s.name}`} onClick={() => openEdit(s)} className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50"><Pencil className="h-4 w-4" /></button>
                          <button aria-label={`Remove ${s.name}`} onClick={() => setDel(s)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        <div className="space-y-2"><RouteMap stops={stops} /><p className="text-xs text-slate-400">Map by OpenStreetMap. Lines are straight lines between stops, coloured by travel mode.</p></div>
      </div>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit stop' : form?.afterId ? 'Insert a stop' : 'Add a stop'}>
        {form && (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <div><label className="label" htmlFor="st-name">Place name</label><input id="st-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ajmer" autoFocus /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="st-arr">Planned arrival</label><input id="st-arr" type="datetime-local" className="input" value={form.arrivalAt} onChange={(e) => setForm({ ...form, arrivalAt: e.target.value })} /></div>
              <div><label className="label" htmlFor="st-dep">Planned departure</label><input id="st-dep" type="datetime-local" className="input" value={form.departureAt} onChange={(e) => setForm({ ...form, departureAt: e.target.value })} /></div>
            </div>
            {stayLabel(fromLocalInput(form.arrivalAt), fromLocalInput(form.departureAt)) && <p className="text-xs font-semibold text-indigo-600">Duration of stay: {stayLabel(fromLocalInput(form.arrivalAt), fromLocalInput(form.departureAt))}</p>}
            <div><label className="label" htmlFor="st-mode">Travel mode to reach this stop</label><select id="st-mode" className="input" value={form.travelMode} onChange={(e) => setForm({ ...form, travelMode: e.target.value })}>{TRAVEL_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></div>
            <div><label className="label" htmlFor="st-notes">Notes</label><textarea id="st-notes" rows={2} className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button type="submit" loading={busy}>Save stop</Button></div>
          </form>
        )}
      </Modal>
      <Modal open={Boolean(del)} onClose={() => setDel(null)} title="Remove this stop?">
        <p className="text-sm text-slate-600">&ldquo;{del?.name}&rdquo; will be removed from the shared route for everyone.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setDel(null)}>Keep</Button><Button variant="danger" loading={busy} onClick={() => run(async () => { await deleteStop(del.id); setDel(null); }, 'Stop removed.')}>Remove</Button></div>
      </Modal>
    </div>
  );
}
