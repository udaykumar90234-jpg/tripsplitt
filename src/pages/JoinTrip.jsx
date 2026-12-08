import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import Loading from '../components/Loading.jsx';
import Button from '../components/Button.jsx';
import { joinTrip } from '../services/tripService.js';
import { useToast } from '../components/Toast.jsx';

/** /join/ABC123 : joins the trip (joining time is recorded) and opens it. */
export default function JoinTrip() {
  const { code } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true;
    joinTrip(code)
      .then((id) => { if (live) { toast.success('You joined the trip!'); nav(`/trip/${id}`, { replace: true }); } })
      .catch((e) => live && setErr(e.message));
    return () => { live = false; };
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!err) return <Loading full text="Joining trip..." />;
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-2xl font-extrabold text-slate-900">Could not join the trip</h1>
      <p className="mt-2 text-rose-600">{err}</p>
      <Link to="/dashboard" className="mt-6 inline-block"><Button>Back to dashboard</Button></Link>
    </div>
  );
}
