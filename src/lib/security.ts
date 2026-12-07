import type { SecurityAlert } from '../types';
import { generateUUID, getDeviceIdentity, getOrCreateDeviceId } from './identity';
import {
  ALERT_EMAIL,
  ALERT_WEBHOOK_URL,
  isSupabaseConfigured,
  supabase,
} from './supabase';

const FAILED_ATTEMPTS_KEY = 'tapbite_admin_failed_attempts';
const LOCAL_ALERTS_KEY = 'tapbite_security_alerts_v1';

export function getFailedPinAttempts(): number {
  const raw = localStorage.getItem(FAILED_ATTEMPTS_KEY);
  const parsed = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function incrementFailedPinAttempts(): number {
  const next = getFailedPinAttempts() + 1;
  localStorage.setItem(FAILED_ATTEMPTS_KEY, String(next));
  return next;
}

export function resetFailedPinAttempts(): void {
  localStorage.removeItem(FAILED_ATTEMPTS_KEY);
}

function readLocalSecurityAlerts(): SecurityAlert[] {
  const raw = localStorage.getItem(LOCAL_ALERTS_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as SecurityAlert[];
  } catch {
    return [];
  }
}

function writeLocalSecurityAlerts(alerts: SecurityAlert[]): void {
  localStorage.setItem(LOCAL_ALERTS_KEY, JSON.stringify(alerts.slice(0, 50)));
}

export async function fetchSecurityAlerts(): Promise<SecurityAlert[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('security_alerts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    if (!error && data) {
      return data as SecurityAlert[];
    }
  }
  return readLocalSecurityAlerts();
}

export async function clearSecurityAlerts(): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    await supabase.from('security_alerts').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  }
  localStorage.removeItem(LOCAL_ALERTS_KEY);
}

export interface PinLockoutReport {
  alert: SecurityAlert;
  emailDispatched: boolean;
  webhookConfigured: boolean;
}

export async function reportFailedPinBreach(attempts: number): Promise<PinLockoutReport> {
  const deviceId = getOrCreateDeviceId();
  const identity = getDeviceIdentity();
  const knownUserName = identity?.userName ?? null;
  const timestamp = new Date().toISOString();

  const details = `Admin PIN failed ${attempts} times on device ${deviceId}${
    knownUserName ? ` (registered name: ${knownUserName})` : ' (unregistered phone)'
  } at ${new Date(timestamp).toLocaleString()}.`;

  let emailDispatched = false;
  const webhookConfigured = Boolean(ALERT_WEBHOOK_URL);

  if (ALERT_WEBHOOK_URL) {
    try {
      const response = await fetch(ALERT_WEBHOOK_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          subject: `🚨 TapBite Security Alert: ${attempts} Failed Admin PIN Attempts`,
          to: ALERT_EMAIL || undefined,
          email: ALERT_EMAIL || undefined,
          message: details,
          device_id: deviceId,
          known_user_name: knownUserName,
          attempts,
          timestamp,
          app: 'TapBite',
        }),
      });
      emailDispatched = response.ok;
    } catch {
      emailDispatched = false;
    }
  }

  const alertRecord: SecurityAlert = {
    id: generateUUID(),
    device_id: deviceId,
    known_user_name: knownUserName,
    attempts,
    email_sent: emailDispatched,
    email_target: ALERT_EMAIL || null,
    details,
    created_at: timestamp,
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('security_alerts')
      .insert({
        device_id: deviceId,
        known_user_name: knownUserName,
        attempts,
        email_sent: emailDispatched,
        email_target: ALERT_EMAIL || null,
        details,
      })
      .select()
      .single();

    if (!error && data) {
      return {
        alert: data as SecurityAlert,
        emailDispatched,
        webhookConfigured,
      };
    }
  }

  const existing = readLocalSecurityAlerts();
  writeLocalSecurityAlerts([alertRecord, ...existing]);

  return {
    alert: alertRecord,
    emailDispatched,
    webhookConfigured,
  };
}
