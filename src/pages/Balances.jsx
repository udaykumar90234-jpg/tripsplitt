import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useTrip } from './TripDetails.jsx';
import Avatar from '../components/Avatar.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { computeBalances, netMap } from '../utils/expenseCalculations.js';
import { simplifyDebts } from '../utils/settlement.js';
import { formatMoney, formatSigned } from '../utils/money.js';

export default function Balances() {
  const { trip, members, expenses } = useTrip();
  const cur = trip.currency;
  const bal = computeBalances(members, expenses);
  const plan = simplifyDebts(netMap(bal));
  const name = (id) => members.find((m) => m.id === id)?.name ?? '?';
  const maxAbs = Math.max(1, ...Object.values(bal).map((b) => Math.abs(b.net)));
  return (
    <div className="space-y-5">
      <div><h2 className="text-xl font-bold">Live balances</h2><p className="text-sm text-slate-500">Positive means the person should receive money. Negative means they owe money.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {members.map((m) => {
          const b = bal[m.id];
          return (
            <div key={m.id} className="card !p-4">
              <div className="flex items-center gap-3"><Avatar name={m.name} /><p className="flex-1 font-bold">{m.name}</p><p className={`text-xl font-extrabold ${b.net > 0 ? 'text-teal-600' : b.net < 0 ? 'text-rose-600' : 'text-slate-400'}`}>{formatSigned(b.net, cur)}</p></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${b.net >= 0 ? 'bg-teal-500' : 'bg-rose-500'}`} style={{ width: `${(Math.abs(b.net) / maxAbs) * 100}%` }} /></div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500"><div><dt>Total paid</dt><dd className="text-sm font-bold text-slate-800">{formatMoney(b.paid, cur)}</dd></div><div><dt>Total consumed</dt><dd className="text-sm font-bold text-slate-800">{formatMoney(b.consumed, cur)}</dd></div></dl>
              <p className="mt-2 text-xs font-semibold text-slate-500">{b.net > 0 ? 'Should receive money' : b.net < 0 ? 'Owes money' : 'Settled'}</p>
            </div>
          );
        })}
      </div>
      <div className="card">
        <h3 className="mb-3 font-bold">Who owes whom (fewest payments)</h3>
        {expenses.length === 0 ? <EmptyState title="No expenses yet" text="Add expenses to see balances." /> : plan.length === 0 ? <p className="flex items-center gap-2 text-sm font-semibold text-teal-600"><CheckCircle2 className="h-5 w-5" />Everyone is settled up.</p> : (
          <ul className="space-y-2">{plan.map((p) => <li key={`${p.from}-${p.to}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm"><b>{name(p.from)}</b><ArrowRight className="h-4 w-4 text-slate-400" /><b>{name(p.to)}</b><span className="ml-auto font-extrabold text-indigo-700">{formatMoney(p.amount, cur)}</span></li>)}</ul>
        )}
      </div>
    </div>
  );
}
