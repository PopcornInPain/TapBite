import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  supabaseAnonKey.length > 10
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: false,
      },
    })
  : null;

export const ADMIN_PIN: string =
  (import.meta.env.VITE_ADMIN_PIN as string | undefined)?.trim() || '1234';

export const ALERT_WEBHOOK_URL: string =
  (import.meta.env.VITE_ALERT_WEBHOOK_URL as string | undefined)?.trim() || '';

export const ALERT_EMAIL: string =
  (import.meta.env.VITE_ALERT_EMAIL as string | undefined)?.trim() || '';
