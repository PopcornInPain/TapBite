import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, ClipboardCheck, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { triggerHaptic } from '../lib/feedback';
import type { AuditDiscrepancy, Snack } from '../types';
import { SnackAvatar } from './SnackAvatar';

interface GhostAuditModalProps {
  isOpen: boolean;
  snacks: Snack[];
  onClose: () => void;
  onCommitAudit: (discrepancies: AuditDiscrepancy[]) => Promise<void>;
}

export function GhostAuditModal({
  isOpen,
  snacks,
  onClose,
  onCommitAudit,
}: GhostAuditModalProps) {
  const [counts, setCounts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const s of snacks) {
      initial[s.id] = String(s.stock_count);
    }
    return initial;
  });
  const [submitting, setSubmitting] = useState(false);

  const discrepancies = useMemo<AuditDiscrepancy[]>(() => {
    return snacks
      .map((snack) => {
        const raw = counts[snack.id];
        const physicalCount =
          raw === undefined || raw === ''
            ? snack.stock_count
            : Math.max(0, Number.parseInt(raw, 10) || 0);
        return {
          snack,
          physicalCount,
          digitalCount: snack.stock_count,
          delta: physicalCount - snack.stock_count,
        };
      })
      .filter((d) => d.delta !== 0);
  }, [snacks, counts]);

  if (!isOpen) return null;

  const missingItems = discrepancies.filter((d) => d.delta < 0);
  const surplusItems = discrepancies.filter((d) => d.delta > 0);

  const handleApply = async () => {
    if (discrepancies.length === 0) {
      onClose();
      return;
    }
    setSubmitting(true);
    try {
      await onCommitAudit(discrepancies);
      triggerHaptic([40, 30, 50]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-3xl glass-card-elevated shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <ClipboardCheck className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Ghost Audit — Shelf Check</h2>
              <p className="text-xs text-zinc-400">
                Enter physical cabinet count to detect unlogged missing snacks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-zinc-800/80 flex items-center justify-center text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {snacks.map((snack) => {
            const val = counts[snack.id] ?? String(snack.stock_count);
            const physical = val === '' ? snack.stock_count : Math.max(0, Number.parseInt(val, 10) || 0);
            const delta = physical - snack.stock_count;
            const isMissing = delta < 0;
            const isSurplus = delta > 0;

            return (
              <div
                key={snack.id}
                className={`rounded-2xl p-3.5 border transition ${
                  isMissing
                    ? 'bg-rose-500/10 border-rose-500/40'
                    : isSurplus
                      ? 'bg-sky-500/10 border-sky-500/35'
                      : 'bg-zinc-900/70 border-white/8'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SnackAvatar snack={snack} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{snack.name}</p>
                      <p className="text-xs text-zinc-400">
                        Digital count: <span className="font-mono text-zinc-200">{snack.stock_count}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <label className="text-[11px] uppercase tracking-wider text-zinc-500">
                      Physical
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={val}
                      onChange={(e) =>
                        setCounts((prev) => ({ ...prev, [snack.id]: e.target.value }))
                      }
                      className="w-20 rounded-xl bg-zinc-950 border border-white/15 px-3 py-2 text-center font-mono text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                    />
                  </div>
                </div>

                {isMissing && (
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      ⚠️ Unlogged Missing Stock: {Math.abs(delta)}x {snack.name}
                    </span>
                  </div>
                )}

                {isSurplus && (
                  <div className="mt-2.5 text-xs font-medium text-sky-300">
                    +{delta} unlogged restock detected (will adjust upward)
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Summary footer */}
        <div className="border-t border-white/10 p-5 bg-zinc-950/70 space-y-3">
          {missingItems.length > 0 ? (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Discrepancy Alert ({missingItems.length} item{missingItems.length > 1 ? 's' : ''} short)
              </div>
              {missingItems.map((m) => (
                <div key={m.snack.id}>
                  • Unlogged Missing Stock: {Math.abs(m.delta)}x {m.snack.name}
                </div>
              ))}
            </div>
          ) : surplusItems.length > 0 ? (
            <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 px-3.5 py-2 text-xs text-sky-200">
              {surplusItems.length} item(s) have more physical stock than digital records.
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
              <CheckCircle2 className="h-4 w-4" />
              Shelf matches digital inventory 100%. No ghost snacks!
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold text-sm py-3 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleApply}
              className={`flex-[1.5] rounded-2xl font-bold text-sm py-3 transition cursor-pointer ${
                missingItems.length > 0
                  ? 'bg-rose-500 hover:bg-rose-400 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
              }`}
            >
              {submitting
                ? 'Syncing Audit...'
                : discrepancies.length > 0
                  ? `Reconcile ${discrepancies.length} Adjustment${discrepancies.length > 1 ? 's' : ''}`
                  : 'Done — All Clear'}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
