import { motion } from 'framer-motion';
import {
  ArrowUpDown,
  Info,
  Nfc,
  Shield,
  Sparkles,
  Tag,
  UserRoundCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ModeBadge } from '../components/ModeBadge';
import { OnboardingModal } from '../components/OnboardingModal';
import { ProductInfoModal } from '../components/ProductInfoModal';
import { GridSkeleton } from '../components/Skeletons';
import { SnackAvatar } from '../components/SnackAvatar';
import { getStockStatusMeta, sortSnacks, triggerHaptic } from '../lib/feedback';
import {
  clearUserNameOnly,
  getDeviceIdentity,
  getOrCreateDeviceId,
  saveDeviceIdentity,
} from '../lib/identity';
import { fetchSnacks } from '../lib/store';
import type { DeviceIdentity, Snack, SortOption } from '../types';

export function HomePage() {
  const navigate = useNavigate();
  const [snacks, setSnacks] = useState<Snack[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [identity, setIdentity] = useState<DeviceIdentity | null>(() => {
    getOrCreateDeviceId();
    return getDeviceIdentity();
  });
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [sortBy, setSortBy] = useState<SortOption>('az');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');
  const [infoSnack, setInfoSnack] = useState<Snack | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchSnacks()
      .then((list) => {
        if (!cancelled) {
          setSnacks(list);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load pantry');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const s of snacks) {
      for (const t of s.tags ?? []) {
        set.add(t);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [snacks]);

  const displayedSnacks = useMemo(() => {
    const filtered =
      selectedTag === 'ALL'
        ? snacks
        : snacks.filter((s) =>
            (s.tags ?? []).some((t) => t.toLowerCase() === selectedTag.toLowerCase())
          );
    return sortSnacks(filtered, sortBy);
  }, [snacks, selectedTag, sortBy]);

  const handleSnackTap = (snackId: string) => {
    triggerHaptic(22);
    navigate(`/tap?snack=${encodeURIComponent(snackId)}`);
  };

  const handleSaveIdentity = (name: string) => {
    const saved = saveDeviceIdentity(name);
    setIdentity(saved);
    setShowOnboarding(false);
  };

  const handleSwitchUser = () => {
    clearUserNameOnly();
    setIdentity(null);
    setShowOnboarding(true);
  };

  return (
    <div className="min-h-dvh bg-[#09090B] text-zinc-100 pb-24">
      <OnboardingModal
        isOpen={showOnboarding}
        onSave={handleSaveIdentity}
      />

      <ProductInfoModal snack={infoSnack} onClose={() => setInfoSnack(null)} />

      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#09090B]/80 backdrop-blur-xl">
        <div className="max-w-lg mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Nfc className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white leading-none">
                TapBite
              </h1>
              <p className="text-[11px] text-zinc-400 mt-0.5">Smart NFC Pantry</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ModeBadge />
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-full glass-card hover:bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-200 transition"
            >
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-5 space-y-4">
        {/* Identity / NFC Intro Banner */}
        <section className="rounded-3xl glass-card-elevated p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Cabinet Vending Grid
            </p>
            <p className="mt-1 text-sm text-zinc-300">
              {identity ? (
                <>
                  Signed in as <span className="font-bold text-white">{identity.userName}</span>. Tap any snack to claim.
                </>
              ) : (
                'Tap any snack below to claim & log it immediately.'
              )}
            </p>
          </div>

          {identity ? (
            <button
              type="button"
              onClick={handleSwitchUser}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 border border-white/10 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white transition cursor-pointer"
            >
              <UserRoundCheck className="h-3.5 w-3.5 text-emerald-400" />
              Switch
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 px-3.5 py-2 text-xs font-bold transition cursor-pointer"
            >
              Set Name
            </button>
          )}
        </section>

        {/* Sort & Tag Category Bar */}
        {!loading && snacks.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                <ArrowUpDown className="h-3.5 w-3.5 text-emerald-400" />
                <span>Sort</span>
              </div>

              <select
                aria-label="Sort snacks"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-xl bg-zinc-900/90 border border-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              >
                <option value="az">Name: A – Z</option>
                <option value="za">Name: Z – A</option>
                <option value="stock-asc">Stock: Low to High</option>
                <option value="stock-desc">Stock: High to Low</option>
              </select>
            </div>

            {allTags.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <Tag className="h-3.5 w-3.5 text-zinc-500 shrink-0 mr-0.5" />
                <button
                  type="button"
                  onClick={() => setSelectedTag('ALL')}
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                    selectedTag === 'ALL'
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-zinc-900/80 border-white/8 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold border transition cursor-pointer ${
                      selectedTag === tag
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-zinc-900/80 border-white/8 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Error state */}
        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-4 text-sm text-rose-300">
            {error}
          </div>
        )}

        {/* Snacks Grid */}
        {loading ? (
          <GridSkeleton />
        ) : displayedSnacks.length === 0 ? (
          <div className="rounded-3xl glass-card p-8 text-center">
            <p className="text-sm text-zinc-400">
              {snacks.length === 0
                ? 'No snacks in the cabinet yet.'
                : 'No snacks match this tag filter.'}
            </p>
            {snacks.length === 0 && (
              <Link
                to="/admin"
                className="mt-4 inline-flex items-center justify-center rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs px-4 py-2.5"
              >
                Add Snacks in Admin
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {displayedSnacks.map((snack, index) => {
              const status = getStockStatusMeta(snack);
              const isOut = status.level === 'out';
              const hasProductInfo = Boolean(
                snack.nutrition_facts ||
                  snack.nutrition_image_url ||
                  snack.ingredients ||
                  snack.remarks
              );

              return (
                <motion.div
                  key={snack.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.02 }}
                  className={`relative rounded-2xl glass-card p-3.5 flex flex-col justify-between gap-3 border transition ${status.borderClass} ${
                    isOut ? 'opacity-70' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSnackTap(snack.id)}
                    className="text-left flex flex-col gap-3 cursor-pointer active:scale-[0.97] transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <SnackAvatar snack={snack} size="md" />
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${status.pillClass}`}
                      >
                        {snack.stock_count} &bull; {status.label.replace(' Stock', '')}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-sm font-bold text-white leading-snug line-clamp-1">
                        {snack.name}
                      </h2>
                      {snack.tags && snack.tags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {snack.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-zinc-900 border border-white/8 px-1.5 py-0.5 text-[10px] text-zinc-400"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <span className="text-[11px] text-zinc-400">
                      {isOut ? 'Out of stock' : 'Tap to claim -1'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInfoSnack(snack)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold transition cursor-pointer ${
                        hasProductInfo
                          ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-white/10'
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                      title="View Product Info"
                    >
                      <Info className="h-3 w-3 text-sky-400" />
                      Info
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
