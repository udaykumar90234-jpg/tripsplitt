import { NavLink } from 'react-router-dom';
import { Home, Route, Users, Receipt, Scale, Flag } from 'lucide-react';

const ITEMS = [
  { to: '', label: 'Overview', icon: Home, end: true },
  { to: 'route', label: 'Route', icon: Route },
  { to: 'members', label: 'Members', icon: Users },
  { to: 'expenses', label: 'Expenses', icon: Receipt },
  { to: 'balances', label: 'Balances', icon: Scale },
  { to: 'settlement', label: 'Settlement', icon: Flag },
];

export default function Sidebar({ tripId }) {
  return (
    <aside className="md:w-56 md:shrink-0">
      <nav className="no-print -mx-4 flex gap-1 overflow-x-auto px-4 pb-2 md:sticky md:top-24 md:mx-0 md:flex-col md:overflow-visible md:px-0 md:pb-0">
        {ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={label}
            to={`/trip/${tripId}/${to}`.replace(/\/$/, '')}
            end={end}
            className={({ isActive }) =>
              `flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-200' : 'bg-white text-slate-600 hover:bg-indigo-50 md:bg-transparent'}`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
