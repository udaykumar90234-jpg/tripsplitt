import { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Download, Lock, Receipt, Pin } from 'lucide-react';
import { useTrip } from './TripDetails.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ExpenseForm from '../components/ExpenseForm.jsx';
import { CATEGORY_ICONS } from '../components/iconMaps.js';
import { useToast } from '../components/Toast.jsx';
import { saveExpense, deleteExpense } from '../services/expenseService.js';
import { CATEGORIES, catLabel } from '../utils/constants.js';
import { formatMoney, fromMinor } from '../utils/money.js';
import { dayKey, dayNumber, fmtDate, fmtDateTime } from '../utils/dateHelpers.js';
import { downloadCsv } from '../utils/csv.js';

export default function Expenses() {
  const { trip, members, expenses, isAdmin, isOpen, myMember, reload } = useTrip();
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [who, setWho] = useState('all');
  const [kind, setKind] = useState('all');
  const [view, setView] = useState('list');
  const [form, setForm] = useState(null); // {expense?}
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const name = (id) => members.find((m) => m.id === id)?.name ?? 'Unknown';

  const rows = useMemo(() => expenses.filter((e) => {
    if (cat !== 'all' && e.category !== cat) return false;
    if (kind === 'fixed' && !e.isFixed) return false;
    if (kind === 'regular' && e.isFixed) return false;
    if (who !== 'all' && e.payerId !== who && !e.participants.some((p) => p.memberId === who)) return false;
    const s = q.trim().toLowerCase();
    return !s || e.title.toLowerCase().includes(s) || (e.notes || '').toLowerCase().includes(s) || name(e.payerId).toLowerCase().includes(s);
  }), [expenses, q, cat, who, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    if (view === 'list') return [['', rows]];
    const map = new Map();
    rows.forEach((e) => {
      const k = view === 'date' ? dayKey(e.spentAt) : e.category;
      map.set(k, [...(map.get(k) || []), e]);
    });
    return [...map.entries()].sort((a, b) => (view === 'date' ? (a[0] < b[0] ? 1 : -1) : 0)).map(([k, list]) => [view === 'date' ? `Day ${dayNumber(trip.startDate, list[0].spentAt)} - ${fmtDate(list[0].spentAt)}` : catLabel(k), list]);
  }, [rows, view, trip.startDate]);

  const canChange = (e) => isOpen && (isAdmin || e.createdBy === user.id);
  const submit = async (data) => {
    setBusy(true);
    try {
      await saveExpense(trip.id, data, members, isAdmin);
      toast.success(data.id ? 'Expense updated. Balances recalculated.' : 'Expense added. Balances updated.');
      setForm(null);
      await reload();
    } catch (e) {
      if (e.message === 'CONFLICT') { toast.error('Someone else changed this expense at the same time. The latest version was loaded, please try again.'); setForm(null); await reload(); }
      else toast.error(e.message);
    } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await deleteExpense(del.id); toast.success('Expense deleted. Balances updated.'); setDel(null); await reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const exportCsv = () => downloadCsv(`${trip.name}-expenses.csv`, [
    ['Date', 'Title', 'Category', 'Amount', 'Currency', 'Paid by', 'Split method', 'Shares', 'Fixed expense'],
    ...rows.map((e) => [fmtDateTime(e.spentAt), e.title, catLabel(e.category), fromMinor(e.amountMinor), trip.currency, name(e.payerId), e.splitMethod, e.participants.map((p) => `${name(p.memberId)}=${fromMinor(p.shareMinor)}`).join('; '), e.isFixed ? e.fixedKind : 'no']),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-bold">Expenses</h2><p className="text-sm text-slate-500">{expenses.length} recorded - all amounts in {trip.currency}</p></div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!rows.length}>CSV</Button>
          {isOpen ? <Button icon={Plus} onClick={() => setForm({})} disabled={!myMember}>Add expense</Button> : <span className="badge bg-orange-50 text-orange-700"><Lock className="h-3 w-3" /> Trip closed</span>}
        </div>
      </div>

      <div className="card grid gap-3 !p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input aria-label="Search expenses" className="input !pl-9" placeholder="Search title, notes, payer..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select aria-label="Filter by category" className="input" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
        <select aria-label="Filter by person" className="input" value={who} onChange={(e) => setWho(e.target.value)}><option value="all">Everyone</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <select aria-label="Filter by type" className="input" value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">All types</option><option value="fixed">Pre-booked / fixed</option><option value="regular">Regular</option></select>
      </div>
      <div className="inline-flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[['list', 'List'], ['date', 'By date'], ['category', 'By category']].map(([v, l]) => <button key={v} onClick={() => setView(v)} className={`rounded-lg px-4 py-1.5 transition ${view === v ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>)}
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Receipt} title={expenses.length ? 'No expenses match your filters' : 'No expenses yet'} text={expenses.length ? 'Try clearing the search or filters.' : 'Add the first expense, or enter pre-booked costs like hotels in advance.'}>{isOpen && !expenses.length && <Button icon={Plus} onClick={() => setForm({})}>Add expense</Button>}</EmptyState>
      ) : groups.map(([label, list]) => (
        <section key={label || 'all'} className="space-y-2">
          {label && <h3 className="flex items-center justify-between pt-2 text-sm font-bold text-slate-600"><span>{label}</span><span>{formatMoney(list.reduce((a, e) => a + e.amountMinor, 0), trip.currency)}</span></h3>}
          {list.map((e) => {
            const Icon = CATEGORY_ICONS[e.category] || Receipt;
            return (
              <article key={e.id} className="card flex gap-3 !p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600"><Icon className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h4 className="font-bold">{e.title}</h4>{e.isFixed && <span className="badge bg-amber-50 text-amber-700"><Pin className="h-3 w-3" />{e.fixedKind || 'Fixed'}</span>}<span className="badge bg-slate-100 text-slate-600">{catLabel(e.category)}</span></div>
                  <p className="text-xs text-slate-500">{fmtDateTime(e.spentAt)} (Day {dayNumber(trip.startDate, e.spentAt)}) - paid by <b>{name(e.payerId)}</b> - {e.splitMethod === 'equal' ? 'equal' : 'exact'} split</p>
                  <p className="mt-1 text-xs text-slate-600">{e.participants.map((p) => `${name(p.memberId)} ${formatMoney(p.shareMinor, trip.currency)}${p.override ? ' (admin override)' : ''}`).join(' - ')}</p>
                  {e.notes && <p className="mt-1 text-xs italic text-slate-400">{e.notes}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="text-lg font-extrabold">{formatMoney(e.amountMinor, trip.currency)}</span>
                  {canChange(e) && <div className="flex gap-1"><button aria-label={`Edit ${e.title}`} onClick={() => setForm({ expense: e })} className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-50"><Pencil className="h-4 w-4" /></button><button aria-label={`Delete ${e.title}`} onClick={() => setDel(e)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button></div>}
                </div>
              </article>
            );
          })}
        </section>
      ))}

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.expense ? 'Edit expense' : 'Add expense'} wide>
        {form && <ExpenseForm key={form.expense?.id ?? 'new'} trip={trip} members={members} isAdmin={isAdmin} initial={form.expense} defaultPayerId={myMember?.id} busy={busy} onSubmit={submit} onCancel={() => setForm(null)} />}
      </Modal>
      <Modal open={Boolean(del)} onClose={() => setDel(null)} title="Delete this expense?">
        <p className="text-sm text-slate-600">&ldquo;{del?.title}&rdquo; ({del && formatMoney(del.amountMinor, trip.currency)}) will be removed and all balances recalculated.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setDel(null)}>Keep</Button><Button variant="danger" loading={busy} onClick={remove}>Delete</Button></div>
      </Modal>
    </div>
  );
}
