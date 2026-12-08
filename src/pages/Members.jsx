import { useState } from 'react';
import { UserPlus, ShieldCheck, ShieldOff, LogOut, RotateCcw, Clock, Pencil } from 'lucide-react';
import { useTrip } from './TripDetails.jsx';
import Avatar from '../components/Avatar.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { addGuest, markLeft, reactivate, setRole, updateMember } from '../services/memberService.js';
import { fmtDateTime, fromLocalInput, toLocalInput } from '../utils/dateHelpers.js';

export default function Members() {
  const { members, isAdmin, reload, trip } = useTrip();
  const toast = useToast();
  const [guest, setGuest] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); toast.success(ok); await reload(); return true; } catch (e) { toast.error(e.message); return false; } finally { setBusy(false); }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-bold">Members</h2><p className="text-sm text-slate-500">Join code: <b className="tracking-widest">{trip.joinCode}</b>. Joining and leaving times decide who is charged for what.</p></div>
        {isAdmin && <Button icon={UserPlus} onClick={() => setGuest({ name: '', joinedAt: toLocalInput(new Date().toISOString()) })}>Add guest member</Button>}
      </div>
      <div className="card bg-indigo-50/50 text-sm text-slate-600"><Clock className="mr-1 inline h-4 w-4 text-indigo-500" />An expense only includes members who were on the trip at the expense time. Late joiners are not charged for earlier expenses and early leavers are not charged after they left. Admins can override this for a single expense.</div>
      <ul className="grid gap-3 md:grid-cols-2">
        {members.map((m) => (
          <li key={m.id} className="card !p-4">
            <div className="flex items-center gap-3">
              <Avatar name={m.name} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{m.name}</p>
                <p className="truncate text-xs text-slate-500">{m.email || (m.userId ? '' : 'Guest (no account)')}</p>
                <div className="mt-1 flex flex-wrap gap-1.5"><span className={`badge ${m.role === 'admin' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'}`}>{m.role === 'admin' ? 'Admin' : 'Member'}</span><span className={`badge ${m.leftAt ? 'bg-orange-100 text-orange-700' : 'bg-teal-100 text-teal-700'}`}>{m.leftAt ? 'Left' : 'Active'}</span></div>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">Joined {fmtDateTime(m.joinedAt)}{m.leftAt ? ` - Left ${fmtDateTime(m.leftAt)}` : ''}</p>
            {isAdmin && (
              <div className="mt-3 flex flex-wrap gap-2">
                {m.role === 'admin' ? <Button size="sm" variant="secondary" icon={ShieldOff} loading={busy} onClick={() => run(() => setRole(m.id, 'member'), `${m.name} is now a member.`)}>Demote</Button> : <Button size="sm" variant="secondary" icon={ShieldCheck} loading={busy} onClick={() => run(() => setRole(m.id, 'admin'), `${m.name} is now an admin.`)}>Make admin</Button>}
                {m.leftAt ? <Button size="sm" variant="secondary" icon={RotateCcw} loading={busy} onClick={() => run(() => reactivate(m.id), `${m.name} is active again.`)}>Reactivate</Button> : <Button size="sm" variant="danger" icon={LogOut} loading={busy} onClick={() => run(() => markLeft(m.id), `${m.name} marked as left (exit time recorded).`)}>Mark as left</Button>}
                <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit({ id: m.id, name: m.name, joinedAt: toLocalInput(m.joinedAt), leftAt: toLocalInput(m.leftAt) })}>Edit times</Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      <Modal open={Boolean(guest)} onClose={() => setGuest(null)} title="Add a guest member">
        {guest && (
          <form onSubmit={async (e) => { e.preventDefault(); if (guest.name.trim().length < 2) return toast.error('Please enter a name.'); if (await run(() => addGuest(trip.id, { displayName: guest.name, joinedAt: fromLocalInput(guest.joinedAt) }), `${guest.name} added.`)) setGuest(null); }} className="space-y-3" noValidate>
            <p className="text-sm text-slate-500">For a friend without an account. Friends with an account can join using the trip code.</p>
            <div><label className="label" htmlFor="g-name">Name</label><input id="g-name" className="input" value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} autoFocus /></div>
            <div><label className="label" htmlFor="g-join">Joined on</label><input id="g-join" type="datetime-local" className="input" value={guest.joinedAt} onChange={(e) => setGuest({ ...guest, joinedAt: e.target.value })} /></div>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setGuest(null)}>Cancel</Button><Button type="submit" loading={busy}>Add</Button></div>
          </form>
        )}
      </Modal>
      <Modal open={Boolean(edit)} onClose={() => setEdit(null)} title={`Edit times: ${edit?.name ?? ''}`}>
        {edit && (
          <form onSubmit={async (e) => { e.preventDefault(); if (!edit.joinedAt) return toast.error('A joining time is required.'); if (await run(() => updateMember(edit.id, { joinedAt: fromLocalInput(edit.joinedAt), leftAt: fromLocalInput(edit.leftAt) }), 'Times updated. Existing expense splits are not changed.')) setEdit(null); }} className="space-y-3" noValidate>
            <div><label className="label" htmlFor="m-join">Joined</label><input id="m-join" type="datetime-local" className="input" value={edit.joinedAt} onChange={(e) => setEdit({ ...edit, joinedAt: e.target.value })} /></div>
            <div><label className="label" htmlFor="m-left">Left (leave empty if still on the trip)</label><input id="m-left" type="datetime-local" className="input" value={edit.leftAt} onChange={(e) => setEdit({ ...edit, leftAt: e.target.value })} /></div>
            <p className="text-xs text-slate-400">Old expenses keep their saved splits. New expenses use these times.</p>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
          </form>
        )}
      </Modal>
    </div>
  );
}
