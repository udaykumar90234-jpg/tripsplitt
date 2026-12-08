import { useState } from 'react';
import { Pie, PieChart, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from 'recharts';
import { Lock, Unlock, Printer, Download, CheckCircle2, ArrowRight } from 'lucide-react';
import { useTrip } from './TripDetails.jsx';
import Button from '../components/Button.jsx';
import Modal from '../components/Modal.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import { updateTrip } from '../services/tripService.js';
import { CATEGORIES, catLabel } from '../utils/constants.js';
import { categoryTotals, computeBalances, dailyTotals, netMap, totalSpent } from '../utils/expenseCalculations.js';
import { simplifyDebts, verifySettlement } from '../utils/settlement.js';
import { formatMoney, formatSigned, fromMinor } from '../utils/money.js';
import { dayNumber, eachDay } from '../utils/dateHelpers.js';
import { downloadCsv } from '../utils/csv.js';

export default function Settlement() {
  const { trip, members, expenses, isAdmin, isOpen, reload } = useTrip();
  const toast = useToast();
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const cur = trip.currency;
  const money = (v) => formatMoney(Math.round(v * 100), cur);
  const bal = computeBalances(members, expenses);
  const net = netMap(bal);
  const plan = simplifyDebts(net);
  const name = (id) => members.find((m) => m.id === id)?.name ?? '?';
  const total = totalSpent(expenses);
  const cats = categoryTotals(expenses);
  const pie = CATEGORIES.filter((c) => cats[c.id]).map((c) => ({ name: c.label, value: cats[c.id] / 100, color: c.color }));
  const people = members.map((m) => ({ name: m.name, Paid: bal[m.id].paid / 100, Consumed: bal[m.id].consumed / 100 }));
  const daily = dailyTotals(expenses);
  const lastDay = [...Object.keys(daily), trip.endDate, trip.startDate].sort().pop();
  const series = eachDay(trip.startDate, lastDay).map((k) => ({ day: `Day ${dayNumber(trip.startDate, `${k}T12:00:00`)}`, Spent: (daily[k] || 0) / 100 }));
  const verified = verifySettlement(net, plan);

  const change = async () => {
    setBusy(true);
    try {
      await updateTrip(trip.id, { status: confirm === 'close' ? 'closed' : 'open' });
      toast.success(confirm === 'close' ? 'Trip closed. Final report generated.' : 'Trip reopened.');
      setConfirm(null);
      await reload();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  const exportCsv = () => downloadCsv(`${trip.name}-settlement.csv`, [
    ['Person', 'Paid', 'Consumed', 'Net'], ...members.map((m) => [m.name, fromMinor(bal[m.id].paid), fromMinor(bal[m.id].consumed), fromMinor(bal[m.id].net)]),
    [], ['From', 'To', 'Amount'], ...plan.map((p) => [name(p.from), name(p.to), fromMinor(p.amount)]),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Final analytics & settlement</h2>
          <p className="text-sm text-slate-500">{isOpen ? 'Provisional report: the trip is still open and numbers can change.' : 'Final report: the trip is closed.'}</p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
          <Button variant="secondary" icon={Download} onClick={exportCsv}>CSV</Button>
          {isAdmin && (isOpen ? <Button variant="accent" icon={Lock} onClick={() => setConfirm('close')}>Close trip</Button> : <Button icon={Unlock} onClick={() => setConfirm('reopen')}>Reopen trip</Button>)}
        </div>
      </div>

      {expenses.length === 0 ? <EmptyState title="Nothing to settle yet" text="Add some expenses and the report will appear here." /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card"><p className="text-xs font-semibold text-slate-500">Total trip cost</p><p className="text-2xl font-extrabold">{formatMoney(total, cur)}</p></div>
            <div className="card"><p className="text-xs font-semibold text-slate-500">Expenses</p><p className="text-2xl font-extrabold">{expenses.length}</p></div>
            <div className="card"><p className="text-xs font-semibold text-slate-500">Payments needed</p><p className="text-2xl font-extrabold">{plan.length}</p></div>
          </div>

          <div className="card">
            <h3 className="mb-3 font-bold">Settlement plan</h3>
            {plan.length === 0 ? <p className="flex items-center gap-2 font-semibold text-teal-600"><CheckCircle2 className="h-5 w-5" />Everyone is already settled.</p> : (
              <ul className="space-y-2">{plan.map((p) => <li key={`${p.from}-${p.to}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-50 to-orange-50 p-3"><span className="font-bold">{name(p.from)}</span><span className="text-slate-500">pays</span><span className="font-bold">{name(p.to)}</span><ArrowRight className="h-4 w-4 text-slate-300" /><span className="ml-auto text-lg font-extrabold text-indigo-700">{formatMoney(p.amount, cur)}</span></li>)}</ul>
            )}
            <p className="mt-3 text-xs text-slate-400">{verified ? 'Check passed: paying these amounts brings every balance to exactly zero.' : 'Warning: the plan does not clear all balances.'}</p>
          </div>

          <div className="card overflow-x-auto">
            <h3 className="mb-3 font-bold">Per-person summary</h3>
            <table className="w-full min-w-[480px] text-sm"><thead><tr className="border-b text-left text-xs text-slate-500"><th scope="col" className="py-2">Person</th><th scope="col">Paid</th><th scope="col">Consumed (spending)</th><th scope="col" className="text-right">Net</th></tr></thead>
              <tbody>{members.map((m) => <tr key={m.id} className="border-b border-slate-50"><td className="py-2 font-semibold">{m.name}</td><td>{formatMoney(bal[m.id].paid, cur)}</td><td>{formatMoney(bal[m.id].consumed, cur)}</td><td className={`text-right font-bold ${bal[m.id].net > 0 ? 'text-teal-600' : bal[m.id].net < 0 ? 'text-rose-600' : ''}`}>{formatSigned(bal[m.id].net, cur)}</td></tr>)}</tbody></table>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="card"><h3 className="mb-2 font-bold">Spending by category</h3>
              <div className="h-72"><ResponsiveContainer><PieChart><Pie data={pie} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>{pie.map((p) => <Cell key={p.name} fill={p.color} />)}</Pie><Tooltip formatter={money} /><Legend /></PieChart></ResponsiveContainer></div></div>
            <div className="card"><h3 className="mb-2 font-bold">Paid vs consumed per person</h3>
              <div className="h-72"><ResponsiveContainer><BarChart data={people}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} width={60} /><Tooltip formatter={money} /><Legend /><Bar dataKey="Paid" fill="#6366f1" radius={[6, 6, 0, 0]} /><Bar dataKey="Consumed" fill="#f97316" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
            <div className="card lg:col-span-2"><h3 className="mb-2 font-bold">Day-wise spending trend</h3>
              <div className="h-72"><ResponsiveContainer><LineChart data={series}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} width={60} /><Tooltip formatter={money} /><Line type="monotone" dataKey="Spent" stroke="#14b8a6" strokeWidth={3} dot={{ r: 4 }} /></LineChart></ResponsiveContainer></div></div>
          </div>
          <p className="text-xs text-slate-400">Categories: {Object.entries(cats).map(([k, v]) => `${catLabel(k)} ${formatMoney(v, cur)}`).join(', ')}</p>
        </>
      )}

      <Modal open={Boolean(confirm)} onClose={() => setConfirm(null)} title={confirm === 'close' ? 'Close this trip?' : 'Reopen this trip?'}>
        <p className="text-sm text-slate-600">{confirm === 'close' ? 'Closing locks expenses and the route and marks the report as final. You can reopen it later.' : 'Reopening lets members add and edit expenses and route stops again.'}</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button><Button variant={confirm === 'close' ? 'accent' : 'primary'} loading={busy} onClick={change}>{confirm === 'close' ? 'Close trip' : 'Reopen trip'}</Button></div>
      </Modal>
    </div>
  );
}
