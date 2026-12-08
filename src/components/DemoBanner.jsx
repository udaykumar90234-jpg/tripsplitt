import { Info } from 'lucide-react';
import { isSupabaseConfigured } from '../services/backend.js';

export default function DemoBanner() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="no-print bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-xs font-medium text-amber-800">
      <Info className="mr-1 inline h-3.5 w-3.5" />
      LOCAL DEMO MODE: data is saved only in this browser (no shared database). Add Supabase keys in <code>.env</code> for real multi-user sync.
    </div>
  );
}
