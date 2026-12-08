import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Route, Receipt, Users, Clock, Scale, BarChart3, ArrowRight, Sparkles, Train, Car, Bus } from 'lucide-react';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import Button from '../components/Button.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { isSupabaseConfigured } from '../services/backend.js';
import { startLocalDemoSession } from '../services/demoTrip.js';

const FEATURES = [
  { icon: Route, title: 'Multi-stop routes', text: 'Delhi to Udaipur with any number of stops. Reorder, insert and pick a travel mode for every leg.', color: 'from-indigo-500 to-violet-500' },
  { icon: Users, title: 'Collaborate live', text: 'Invite friends with a 6-character code or link. Everyone sees the same plan and expenses.', color: 'from-teal-500 to-emerald-500' },
  { icon: Clock, title: 'Late joiners & early leavers', text: 'People are only charged for expenses while they were actually on the trip.', color: 'from-orange-500 to-rose-500' },
  { icon: Receipt, title: 'Equal or exact splits', text: 'Split among selected people. Rounding always adds up to the exact total.', color: 'from-fuchsia-500 to-pink-500' },
  { icon: Scale, title: 'Live balances', text: 'See who paid, who consumed and who owes whom, updated with every expense.', color: 'from-sky-500 to-indigo-500' },
  { icon: BarChart3, title: 'Smart settlement', text: 'Debts are simplified to the fewest payments, with charts for the final report.', color: 'from-amber-500 to-orange-500' },
];

export default function LandingPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const demo = async () => {
    if (isSupabaseConfigured) return nav(user ? '/dashboard' : '/signup');
    setBusy(true);
    try {
      nav(`/trip/${await startLocalDemoSession()}`);
    } catch {
      setBusy(false);
    }
  };
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-indigo-700">Skip to main content</a>
      <Navbar transparent />
      <main id="main">
      <section className="relative overflow-hidden bg-gradient-to-br from-navy-900 via-indigo-900 to-violet-800 text-white">
        <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="absolute -left-20 bottom-0 h-80 w-80 rounded-full bg-teal-400/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 md:py-24 lg:grid-cols-2">
          <div>
            <span className="badge bg-white/10 text-orange-200"><Sparkles className="h-3.5 w-3.5" /> Group trips without the money headache</span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">Plan together.<br /><span className="bg-gradient-to-r from-orange-300 to-pink-300 bg-clip-text text-transparent">Split fairly.</span></h1>
            <p className="mt-5 max-w-xl text-lg text-indigo-100">TripSplit is a collaborative trip planner with multi-stop routes and smart expense settlement. Friends join late, leave early, share some costs and not others, and everybody still knows exactly who owes whom.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? '/dashboard' : '/signup'}><Button variant="accent" size="lg" icon={ArrowRight}>{user ? 'Go to dashboard' : 'Get started free'}</Button></Link>
              <Button variant="secondary" size="lg" onClick={demo} loading={busy}>See the Rajasthan demo</Button>
              {!user && <Link to="/login"><Button variant="ghost" size="lg" className="!text-white hover:!bg-white/10">Log in</Button></Link>}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md" aria-hidden="true">
            <div className="rounded-3xl bg-white p-5 text-slate-800 shadow-2xl">
              <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">Rajasthan Trip</p>
              <div className="mt-3 space-y-2">
                {[['Delhi', null], ['Jaipur', Train], ['Ajmer', Car], ['Pushkar', Car], ['Udaipur', Bus]].map(([n, I], i) => (
                  <div key={n} className="flex items-center gap-3">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">{i + 1}</span>
                    <span className="flex-1 font-semibold">{n}</span>
                    {I && <I className="h-4 w-4 text-slate-400" />}
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm">
                <p className="font-bold">Settle up</p>
                <p className="text-slate-600">Riya pays Aman, Karan pays Aman, Neha pays Aman: 3 payments instead of a tangle.</p>
              </div>
            </div>
            <div className="absolute -bottom-4 -left-4 rounded-2xl bg-teal-500 px-4 py-2 text-sm font-bold shadow-lg">+ Neha joined on Day 4</div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-4 py-16">
        <h2 className="text-center text-3xl font-extrabold text-navy-900">Everything a group trip needs</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-slate-500">One shared place for the route, the money and the final settle-up.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text, color }) => (
            <div key={title} className="card transition hover:-translate-y-1 hover:shadow-lg">
              <span className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-white ${color}`}><Icon className="h-5 w-5" /></span>
              <h3 className="font-bold text-slate-900">{title}</h3>
              <p className="mt-1 text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className="bg-white py-16">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-3xl font-extrabold text-navy-900">How it works</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {['Create a trip and share the code', 'Plan the route together', 'Add expenses as you go', 'Close the trip and settle up'].map((t, i) => (
              <div key={t} className="text-center">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-rose-500 text-lg font-extrabold text-white">{i + 1}</span>
                <p className="font-semibold text-slate-700">{t}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 text-center"><Link to={user ? '/dashboard' : '/signup'}><Button size="lg">Start your first trip</Button></Link></div>
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
}
