import { motion } from 'framer-motion';
import { Delete, Lock, MailWarning, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { triggerHaptic } from '../lib/feedback';
import {
  getFailedPinAttempts,
  incrementFailedPinAttempts,
  reportFailedPinBreach,
  resetFailedPinAttempts,
} from '../lib/security';
import { ADMIN_PIN, ALERT_EMAIL } from '../lib/supabase';

interface PinPadProps {
  onSuccess: () => void;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export function PinPad({ onSuccess }: PinPadProps) {
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [failedCount, setFailedCount] = useState(() => getFailedPinAttempts());
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    triggerHaptic(18);
    const next = pin + digit;
    setPin(next);
    setErrorMsg('');

    if (next.length === 4) {
      if (next === ADMIN_PIN) {
        resetFailedPinAttempts();
        setFailedCount(0);
        setAlertNotice(null);
        triggerHaptic([35, 30, 50]);
        onSuccess();
      } else {
        const attempts = incrementFailedPinAttempts();
        setFailedCount(attempts);
        triggerHaptic([60, 40, 60]);
        setShake(true);
        setErrorMsg(`Incorrect PIN (Attempt ${attempts}).`);

        if (attempts > 3) {
          void reportFailedPinBreach(attempts).then((report) => {
            if (report.emailDispatched) {
              setAlertNotice(
                `Security alert sent to ${ALERT_EMAIL || 'admin email'} (${attempts} failed attempts).`
              );
            } else if (report.webhookConfigured) {
              setAlertNotice(
                `Breach logged (${attempts} attempts). Email webhook failed to respond.`
              );
            } else {
              setAlertNotice(
                `Breach logged in Admin Security Log (${attempts} failed attempts). Add VITE_ALERT_WEBHOOK_URL for email alerts.`
              );
            }
          });
        }

        setTimeout(() => {
          setShake(false);
          setPin('');
        }, 480);
      }
    }
  };

  const handleDelete = () => {
    if (!pin.length) return;
    triggerHaptic(15);
    setPin((p) => p.slice(0, -1));
    setErrorMsg('');
  };

  return (
    <div className="min-h-dvh bg-[#09090B] flex flex-col items-center justify-center px-5 py-8">
      <div className="w-full max-w-xs flex flex-col items-center">
        <div
          className={`h-14 w-14 rounded-2xl bg-zinc-900 border flex items-center justify-center mb-5 shadow-lg ${
            failedCount > 3 ? 'border-rose-500/50' : 'border-white/10'
          }`}
        >
          <Lock
            className={`h-6 w-6 ${failedCount > 3 ? 'text-rose-400' : 'text-emerald-400'}`}
          />
        </div>

        <h1 className="text-xl font-bold text-white tracking-tight">TapBite Admin Lock</h1>
        <p className="mt-1 text-sm text-zinc-400 text-center">
          Enter 4-digit PIN to manage inventory &amp; audit logs
        </p>

        {/* PIN Dots */}
        <motion.div
          animate={shake ? { x: [-10, 10, -8, 8, -4, 4, 0] } : { x: 0 }}
          transition={{ duration: 0.4 }}
          className="mt-7 mb-3 flex items-center gap-4"
        >
          {[0, 1, 2, 3].map((index) => {
            const filled = index < pin.length;
            return (
              <div
                key={index}
                className={`h-4 w-4 rounded-full transition-all duration-150 ${
                  errorMsg
                    ? 'bg-rose-500 scale-110 shadow-[0_0_12px_rgba(244,63,94,0.6)]'
                    : filled
                      ? 'bg-emerald-400 scale-110 shadow-[0_0_12px_rgba(16,185,129,0.6)]'
                      : 'bg-zinc-800 border border-white/15'
                }`}
              />
            );
          })}
        </motion.div>

        <div className="min-h-5 mb-3 flex items-center justify-center text-center">
          {errorMsg ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              {errorMsg}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-600">Default demo PIN: 1234</span>
          )}
        </div>

        {alertNotice && (
          <div className="mb-4 w-full rounded-2xl bg-rose-500/15 border border-rose-500/35 px-3 py-2.5 text-[11px] text-rose-200 flex items-start gap-2">
            <MailWarning className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{alertNotice}</span>
          </div>
        )}

        {/* Keypad */}
        <div className="grid grid-cols-3 gap-3 w-full">
          {KEYS.map((key, idx) => {
            if (key === '') {
              return <div key={`empty-${idx}`} />;
            }

            if (key === 'del') {
              return (
                <button
                  key="del"
                  type="button"
                  onClick={handleDelete}
                  aria-label="Delete digit"
                  className="h-16 rounded-2xl glass-card flex items-center justify-center text-zinc-400 hover:text-white active:scale-95 transition cursor-pointer"
                >
                  <Delete className="h-5 w-5" />
                </button>
              );
            }

            return (
              <button
                key={key}
                type="button"
                onClick={() => handleDigit(key)}
                className="h-16 rounded-2xl glass-card hover:bg-zinc-800/80 active:scale-95 text-2xl font-semibold text-white transition cursor-pointer select-none"
              >
                {key}
              </button>
            );
          })}
        </div>

        <Link
          to="/"
          className="mt-8 text-xs font-medium text-zinc-500 hover:text-zinc-300 transition"
        >
          ← Back to Vending Machine Grid
        </Link>
      </div>
    </div>
  );
}
