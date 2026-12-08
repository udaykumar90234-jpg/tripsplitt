import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Button from './Button.jsx';
import Logo from './Logo.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { signIn, signUp } from '../services/authService.js';
import { isSupabaseConfigured } from '../services/backend.js';
import { startLocalDemoSession } from '../services/demoTrip.js';
import { Sparkles } from 'lucide-react';

export default function AuthForm({ mode }) {
  const signup = mode === 'signup';
  const { user } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = params.get('next') || '/dashboard';
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) nav(next, { replace: true }); }, [user, next, nav]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setInfo('');
    if (signup && f.name.trim().length < 2) return setErr('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(f.email)) return setErr('Please enter a valid email address.');
    if (f.password.length < 6) return setErr('Password must be at least 6 characters.');
    setBusy(true);
    try {
      const res = signup ? await signUp(f) : await signIn(f);
      if (res?.needsConfirmation) setInfo('Account created! Check your email to confirm it, then log in.');
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };
  const demo = async () => {
    setBusy(true);
    try {
      const id = await startLocalDemoSession();
      nav(`/trip/${id}`);
    } catch (ex) {
      setErr(ex.message);
      setBusy(false);
    }
  };

  return (
    <main id="main" className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy-900 via-indigo-900 to-violet-800 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <h1 className="text-center text-2xl font-extrabold text-slate-900">{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mb-5 mt-1 text-center text-sm text-slate-500">{signup ? 'Start planning and splitting in minutes.' : 'Log in to your trips.'}</p>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {signup && (
            <div><label className="label" htmlFor="name">Your name</label><input id="name" className="input" value={f.name} onChange={set('name')} autoComplete="name" /></div>
          )}
          <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" className="input" value={f.email} onChange={set('email')} autoComplete="email" /></div>
          <div><label className="label" htmlFor="password">Password</label><input id="password" type="password" className="input" value={f.password} onChange={set('password')} autoComplete={signup ? 'new-password' : 'current-password'} /></div>
          {err && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{err}</p>}
          {info && <p className="rounded-xl bg-teal-50 p-3 text-sm text-teal-700">{info}</p>}
          <Button type="submit" className="w-full" loading={busy}>{signup ? 'Sign up' : 'Log in'}</Button>
        </form>
        {!isSupabaseConfigured && (
          <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-center">
            <p className="mb-2 text-xs text-amber-800">Local demo mode: accounts live only in this browser.</p>
            <Button variant="accent" size="sm" icon={Sparkles} onClick={demo} loading={busy}>Open the Rajasthan demo trip</Button>
          </div>
        )}
        <p className="mt-5 text-center text-sm text-slate-500">
          {signup ? 'Already have an account? ' : 'New to TripSplit? '}
          <Link className="font-semibold text-indigo-600 hover:underline" to={`${signup ? '/login' : '/signup'}${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`}>{signup ? 'Log in' : 'Sign up'}</Link>
        </p>
      </div>
    </main>
  );
}
