import { motion } from 'framer-motion';
import { FileText, Info, ListChecks, MessageSquareText, Tag, X } from 'lucide-react';
import { getStockStatusMeta } from '../lib/feedback';
import type { Snack } from '../types';
import { SnackAvatar } from './SnackAvatar';

interface ProductInfoModalProps {
  snack: Snack | null;
  onClose: () => void;
}

export function ProductInfoModal({ snack, onClose }: ProductInfoModalProps) {
  if (!snack) return null;

  const status = getStockStatusMeta(snack);
  const hasInfo =
    Boolean(snack.nutrition_facts) ||
    Boolean(snack.nutrition_image_url) ||
    Boolean(snack.ingredients) ||
    Boolean(snack.remarks) ||
    (snack.tags && snack.tags.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-3xl glass-card-elevated shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <SnackAvatar snack={snack} size="md" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">{snack.name}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.pillClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dotClass}`} />
                  {status.label} ({snack.stock_count})
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-zinc-800/80 flex items-center justify-center text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {snack.tags && snack.tags.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <Tag className="h-3.5 w-3.5 text-emerald-400" />
                Categories / Tags
              </div>
              <div className="flex flex-wrap gap-1.5">
                {snack.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-zinc-900 border border-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(snack.nutrition_facts || snack.nutrition_image_url) && (
            <div className="rounded-2xl bg-zinc-950/70 border border-white/8 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <FileText className="h-3.5 w-3.5" />
                Nutrition Facts
              </div>
              {snack.nutrition_facts && (
                <p className="text-xs text-zinc-200 leading-relaxed whitespace-pre-line">
                  {snack.nutrition_facts}
                </p>
              )}
              {snack.nutrition_image_url && (
                <img
                  src={snack.nutrition_image_url}
                  alt={`${snack.name} nutrition facts`}
                  className="w-full max-h-64 rounded-xl border border-white/10 object-contain bg-zinc-900"
                />
              )}
            </div>
          )}

          {snack.ingredients && (
            <div className="rounded-2xl bg-zinc-950/70 border border-white/8 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <ListChecks className="h-3.5 w-3.5" />
                Ingredients
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">
                {snack.ingredients}
              </p>
            </div>
          )}

          {snack.remarks && (
            <div className="rounded-2xl bg-zinc-950/70 border border-white/8 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <MessageSquareText className="h-3.5 w-3.5" />
                Remarks
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">
                {snack.remarks}
              </p>
            </div>
          )}

          {!hasInfo && (
            <div className="rounded-2xl bg-zinc-950/50 border border-white/5 p-6 text-center space-y-2">
              <Info className="h-6 w-6 text-zinc-500 mx-auto" />
              <p className="text-xs text-zinc-400">
                No nutrition facts, ingredients, or remarks added for this item yet.
              </p>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
