import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, User, Plus } from 'lucide-react';
import Logo from './Logo.jsx';
import Button from './Button.jsx';
import Avatar from './Avatar.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { signOut } from '../services/authService.js';

export default function Navbar({ transparent = false }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const logout = async () => {
    await signOut();
    setOpen(false);
    nav('/');
  };
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`;
  return (
    <header className={`sticky top-0 z-40 border-b ${transparent ? 'bg-white/80 border-white/40' : 'bg-white/90 border-slate-100'} backdrop-blur`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Logo to={user ? '/dashboard' : '/'} />
        <nav className="hidden items-center gap-1 md:flex">
          {user ? (
            <>
              <NavLink to="/dashboard" className={link}>Dashboard</NavLink>
              <NavLink to="/trips/new" className={link}>New trip</NavLink>
              <NavLink to="/profile" className={link}>Profile</NavLink>
              <span className="mx-2 h-6 w-px bg-slate-200" />
              <Avatar name={user.name} size="sm" />
              <span className="max-w-[10rem] truncate px-2 text-sm font-semibold text-slate-700">{user.name}</span>
              <Button variant="ghost" size="sm" icon={LogOut} onClick={logout}>Logout</Button>
            </>
          ) : (
            <>
              <a href="/#features" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Features</a>
              <a href="/#how" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">How it works</a>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">Log in</Link>
              <Link to="/signup"><Button size="sm">Get started</Button></Link>
            </>
          )}
        </nav>
        <button className="rounded-lg p-2 text-slate-700 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
      {open && (
        <div className="space-y-1 border-t border-slate-100 bg-white px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
          {user ? (
            <>
              <NavLink to="/dashboard" className={link}>Dashboard</NavLink>
              <NavLink to="/trips/new" className={link}><span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" />New trip</span></NavLink>
              <NavLink to="/profile" className={link}><span className="inline-flex items-center gap-2"><User className="h-4 w-4" />Profile ({user.name})</span></NavLink>
              <button onClick={logout} className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-600 hover:bg-rose-50">Logout</button>
            </>
          ) : (
            <>
              <a href="/#features" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-600">Features</a>
              <a href="/#how" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-600">How it works</a>
              <Link to="/login" className="block rounded-lg px-3 py-2 text-sm font-semibold text-slate-700">Log in</Link>
              <Link to="/signup" className="block rounded-lg bg-indigo-600 px-3 py-2 text-center text-sm font-semibold text-white">Sign up free</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
