import { motion } from 'framer-motion';
import { Nfc, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { triggerHaptic } from '../lib/feedback';

interface OnboardingModalProps {
  isOpen: boolean;
  snackName?: string;
  snackEmoji?: string;
  onSave: (name: string) => void;
}

export function OnboardingModal({
  isOpen,
  snackName,
  snackEmoji,
  onSave,
}: OnboardingModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters so teammates recognize you.');
      triggerHaptic(30);
      return;
    }
    triggerHaptic([35, 25, 35]);
    onSave(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        className="w-full max-w-md rounded-3xl glass-card-elevated p-6 shadow-2xl shadow-emerald-950/30"
      >
        <div className="flex items-center justify-between mb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300">
            <Nfc className="h-3.5 w-3.5" />
            NFC Device Setup
          </div>
          {snackEmoji && (
            <span className="text-2xl" aria-hidden="true">
              {snackEmoji}
            </span>
          )}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-white">
          Who&apos;s taking a snack?
        </h1>
        <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
          {snackName
            ? `Type your name once and hit Save. Your phone will automatically log ${snackName} and future snacks with zero friction.`
            : 'Type your name once and hit Save. Your phone will remember you in browser storage for every future tap.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="tapbite-name-input" className="sr-only">
              Your Name
            </label>
            <input
              id="tapbite-name-input"
              type="text"
              autoFocus
              autoComplete="given-name"
              placeholder="e.g. Alex"
              maxLength={32}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              className="w-full rounded-2xl bg-zinc-950/90 border border-white/15 px-4 py-4 text-lg font-medium text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-400 transition"
            />
            {error && <p className="mt-2 text-xs font-medium text-rose-400">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-zinc-950 font-bold text-base py-4 px-5 shadow-lg shadow-emerald-500/25 transition cursor-pointer"
          >
            Save &amp; Claim Snack
          </button>
        </form>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" />
          <span>Saved locally to this device — never asks again</span>
        </div>
      </motion.div>
    </div>
  );
}
