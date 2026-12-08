import { Link } from 'react-router-dom';
import { Route } from 'lucide-react';

export default function Logo({ to = '/', light = false }) {
  return (
    <Link to={to} className="flex items-center gap-2 font-extrabold text-xl">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-orange-500 text-white shadow-md"><Route className="h-5 w-5" /></span>
      <span className={light ? 'text-white' : 'text-navy-900'}>Trip<span className="text-orange-500">Split</span></span>
    </Link>
  );
}
