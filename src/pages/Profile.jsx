import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import Button from '../components/Button.jsx';
import { useAuth } from '../hooks/useAuth.jsx';
import { signOut, updateProfile } from '../services/authService.js';
import { useToast } from '../components/Toast.jsx';

export default function Profile() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error('Please enter your name.');
    setBusy(true);
    try { await updateProfile({ name }); toast.success('Profile updated.'); } catch (ex) { toast.error(ex.message); } finally { setBusy(false); }
  };
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <h1 className="mb-6 text-3xl font-extrabold text-navy-900">Your profile</h1>
      <form onSubmit={save} className="card space-y-4">
        <div className="flex items-center gap-4"><Avatar name={user.name} size="lg" /><div><p className="font-bold">{user.name}</p><p className="text-sm text-slate-500">{user.email}</p></div></div>
        <div><label className="label" htmlFor="p-name">Display name</label><input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="flex justify-between"><Button type="button" variant="danger" onClick={async () => { await signOut(); nav('/'); }}>Log out</Button><Button type="submit" loading={busy}>Save</Button></div>
      </form>
    </div>
  );
}
