import { useMemo, useState } from 'react';
import Button from './Button.jsx';
import { CATEGORIES, FIXED_KINDS } from '../utils/constants.js';
import { toMinor, fromMinor, formatMoney } from '../utils/money.js';
import { fromLocalInput, toLocalInput } from '../utils/dateHelpers.js';
import { isEligible, validateExpense } from '../utils/expenseCalculations.js';

/** Add / edit expense form. All numbers come from the deterministic utils, never from floating point maths. */
export default function ExpenseForm({ trip, members, isAdmin, initial, defaultPayerId, busy, onSubmit, onCancel }) {
  const editing = Boolean(initial);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [amount, setAmount] = useState(initial ? fromMinor(initial.amountMinor) : '');
  const [category, setCategory] = useState(initial?.category ?? 'food');
  const [spentAt, setSpentAt] = useState(toLocalInput(initial?.spentAt ?? new Date().toISOString()));
  const [payerId, setPayerId] = useState(initial?.payerId ?? defaultPayerId ?? members[0]?.id);
  const [method, setMethod] = useState(initial?.splitMethod ?? 'equal');
  const [isFixed, setIsFixed] = useState(initial?.isFixed ?? false);
  const [fixedKind, setFixedKind] = useState(initial?.fixedKind || FIXED_KINDS[0]);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [touched, setTouched] = useState(editing);
  const [attempted, setAttempted] = useState(false);
  const [selected, setSelected] = useState(() => {
    if (initial) return Object.fromEntries(initial.participants.map((p) => [p.memberId, true]));
    const iso = new Date().toISOString();
    return Object.fromEntries(members.filter((m) => isEligible(m, iso)).map((m) => [m.id, true]));
  });
  const [overrides, setOverrides] = useState(() => Object.fromEntries((initial?.participants ?? []).filter((p) => p.override).map((p) => [p.memberId, true])));
  const [exact, setExact] = useState(() => Object.fromEntries((initial?.participants ?? []).map((p) => [p.memberId, fromMinor(p.shareMinor)])));

  const iso = fromLocalInput(spentAt);
  const amountMinor = toMinor(amount);
  const participantIds = members.filter((m) => selected[m.id]).map((m) => m.id);
  const exactMinor = Object.fromEntries(participantIds.map((id) => [id, toMinor(exact[id] ?? '')]));
  const result = useMemo(
    () => validateExpense({ title, amountMinor, spentAt: iso, payerId, method, participantIds, exact: exactMinor, overrides }, members, isAdmin),
    [title, amountMinor, iso, payerId, method, selected, exact, overrides, members, isAdmin] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const shareOf = (id) => result.participants.find((p) => p.memberId === id)?.shareMinor;

  const changeDate = (value) => {
    setSpentAt(value);
    if (!touched && value) {
      const at = fromLocalInput(value);
      setSelected(Object.fromEntries(members.filter((m) => isEligible(m, at)).map((m) => [m.id, true])));
    }
  };
  const toggle = (id) => {
    setTouched(true);
    setSelected((s) => ({ ...s, [id]: !s[id] }));
  };
  const submit = (e) => {
    e.preventDefault();
    setAttempted(true);
    if (!result.ok) return;
    onSubmit({
      id: initial?.id, version: initial?.version, title, amountMinor, category, spentAt: iso, payerId, method, participantIds,
      exact: exactMinor, overrides, isFixed, fixedKind, notes,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label className="label" htmlFor="e-title">Title</label>
        <input id="e-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Dinner at Chokhi Dhani" maxLength={120} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="e-amount">Amount ({trip.currency})</label>
          <input id="e-amount" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1200.00" />
        </div>
        <div>
          <label className="label" htmlFor="e-cat">Category</label>
          <select id="e-cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="e-date">Date and time</label>
          <input id="e-date" type="datetime-local" className="input" value={spentAt} onChange={(e) => changeDate(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="e-payer">Paid by</label>
          <select id="e-payer" className="input" value={payerId} onChange={(e) => setPayerId(e.target.value)}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      </div>

      <div className="rounded-xl bg-indigo-50/60 p-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-indigo-900">
          <input type="checkbox" checked={isFixed} onChange={(e) => setIsFixed(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
          Pre-booked / fixed expense (hotel, cab, tickets, rental)
        </label>
        {isFixed && (
          <select aria-label="Fixed expense type" className="input mt-2" value={fixedKind} onChange={(e) => setFixedKind(e.target.value)}>
            {FIXED_KINDS.map((k) => <option key={k}>{k}</option>)}
          </select>
        )}
      </div>

      <div>
        <span className="label">Split method</span>
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {[['equal', 'Equal split'], ['exact', 'Exact amounts']].map(([v, l]) => (
            <button type="button" key={v} onClick={() => setMethod(v)} className={`rounded-lg py-2 text-sm font-semibold transition ${method === v ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Shared by (who must pay for this)</span>
        <ul className="space-y-2">
          {members.map((m) => {
            const eligible = iso ? isEligible(m, iso) : true;
            const on = Boolean(selected[m.id]);
            const blocked = !eligible && !overrides[m.id];
            return (
              <li key={m.id} className={`rounded-xl border p-2.5 ${on ? 'border-indigo-200 bg-indigo-50/40' : 'border-slate-200'}`}>
                <div className="flex items-center gap-3">
                  <input type="checkbox" id={`p-${m.id}`} checked={on} onChange={() => toggle(m.id)} disabled={blocked && !on} className="h-4 w-4 accent-indigo-600" />
                  <label htmlFor={`p-${m.id}`} className="flex-1 text-sm font-semibold">{m.name}</label>
                  {on && method === 'equal' && shareOf(m.id) != null && <span className="text-sm font-bold text-indigo-700">{formatMoney(shareOf(m.id), trip.currency)}</span>}
                  {on && method === 'exact' && (
                    <input aria-label={`Exact amount for ${m.name}`} className="input !w-28 !py-1.5 text-right" inputMode="decimal" placeholder="0.00" value={exact[m.id] ?? ''} onChange={(e) => setExact((x) => ({ ...x, [m.id]: e.target.value }))} />
                  )}
                </div>
                {!eligible && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-7 text-xs text-amber-700">
                    <span>Not on the trip at this time.</span>
                    {isAdmin ? (
                      <label className="flex items-center gap-1 font-semibold">
                        <input type="checkbox" checked={Boolean(overrides[m.id])} onChange={(e) => { setTouched(true); setOverrides((o) => ({ ...o, [m.id]: e.target.checked })); setSelected((s) => ({ ...s, [m.id]: e.target.checked })); }} className="accent-amber-600" />
                        Admin override: include anyway
                      </label>
                    ) : <span>Only an admin can include them.</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {method === 'exact' && Number.isInteger(amountMinor) && (
          <p className={`mt-2 text-sm font-semibold ${result.diff === 0 && participantIds.length ? 'text-teal-600' : 'text-rose-600'}`}>
            {result.diff === 0 && participantIds.length ? 'Amounts add up exactly.' : `${result.diff > 0 ? 'Remaining to assign' : 'Over by'}: ${formatMoney(Math.abs(result.diff), trip.currency)}`}
          </p>
        )}
      </div>

      <div>
        <label className="label" htmlFor="e-notes">Notes (optional)</label>
        <input id="e-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} />
      </div>

      {attempted && !result.ok && (
        <ul className="space-y-1 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">
          {result.errors.map((er) => <li key={er}>- {er}</li>)}
        </ul>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Add expense'}</Button>
      </div>
    </form>
  );
}
