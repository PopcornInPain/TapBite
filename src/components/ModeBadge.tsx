import { Database, Sparkles } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export function ModeBadge() {
  if (isSupabaseConfigured) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
        <Database className="h-3 w-3" />
        Live Sync
      </span>
    );
  }

  return (
    <span
      title="Running with localStorage Demo Mode. Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to connect Postgres."
      className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-[11px] font-medium text-amber-300"
    >
      <Sparkles className="h-3 w-3" />
      Demo Mode
    </span>
  );
}
