import { Loader2 } from 'lucide-react';

export default function Loading({ full = false, text = 'Loading...' }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-slate-500 ${full ? 'min-h-[60vh]' : 'py-10'}`} role="status">
      <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      <span className="text-sm font-medium">{text}</span>
    </div>
  );
}
