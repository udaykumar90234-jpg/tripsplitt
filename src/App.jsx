import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation, Link } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.jsx';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Loading from './components/Loading.jsx';
import DemoBanner from './components/DemoBanner.jsx';
import Button from './components/Button.jsx';
import LandingPage from './pages/LandingPage.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const CreateTrip = lazy(() => import('./pages/CreateTrip.jsx'));
const JoinTrip = lazy(() => import('./pages/JoinTrip.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
import TripDetails, { TripOverview } from './pages/TripDetails.jsx';
const RoutePlanner = lazy(() => import('./pages/RoutePlanner.jsx'));
const Members = lazy(() => import('./pages/Members.jsx'));
const Expenses = lazy(() => import('./pages/Expenses.jsx'));
const Balances = lazy(() => import('./pages/Balances.jsx'));
const Settlement = lazy(() => import('./pages/Settlement.jsx'));

function SkipLink() {
  return <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-indigo-700 focus:shadow-lg">Skip to main content</a>;
}
function Protected() {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading full />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <Navbar />
      <DemoBanner />
      <main id="main" tabIndex={-1} className="flex-1 outline-none"><Suspense fallback={<Loading full />}><Outlet /></Suspense></main>
      <Footer />
    </div>
  );
}
function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-5xl font-extrabold grad-text">404</h1>
      <p className="text-slate-600">This page does not exist.</p>
      <Link to="/"><Button>Back to home</Button></Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<Protected />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/trips/new" element={<CreateTrip />} />
        <Route path="/join/:code" element={<JoinTrip />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/trip/:tripId" element={<TripDetails />}>
          <Route index element={<TripOverview />} />
          <Route path="route" element={<RoutePlanner />} />
          <Route path="members" element={<Members />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="balances" element={<Balances />} />
          <Route path="settlement" element={<Settlement />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
