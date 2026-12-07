import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Info,
  PackagePlus,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  UserRoundCheck,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ModeBadge } from '../components/ModeBadge';
import { OnboardingModal } from '../components/OnboardingModal';
import { ProductInfoModal } from '../components/ProductInfoModal';
import { TapScreenSkeleton } from '../components/Skeletons';
import { SnackAvatar } from '../components/SnackAvatar';
import {
  getStockStatusMeta,
  triggerCelebrationConfetti,
  triggerHaptic,
} from '../lib/feedback';
import {
  clearUserNameOnly,
  getDeviceIdentity,
  getOrCreateDeviceId,
  getStoredRestockMode,
  saveDeviceIdentity,
  setStoredRestockMode,
} from '../lib/identity';
import {
  fetchSnackById,
  recordSnackEvent,
  undoSnackLog,
} from '../lib/store';
import type { DeviceIdentity, Snack, SnackLog } from '../types';

export function TapPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const snackId = searchParams.get('snack')?.trim() || '';

  const [identity, setIdentity] = useState<DeviceIdentity | null>(() => {
    getOrCreateDeviceId();
    return getDeviceIdentity();
  });
  const [snack, setSnack] = useState<Snack | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [restockMode, setRestockMode] = useState<boolean>(() => getStoredRestockMode());
  const [tapCountThisVisit, setTapCountThisVisit] = useState(0);
  const [lastLog, setLastLog] = useState<{ log: SnackLog; appliedChange: number } | null>(null);
  const [undoSecondsLeft, setUndoSecondsLeft] = useState(0);
  const [undoSuccessMsg, setUndoSuccessMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [showProductInfo, setShowProductInfo] = useState(false);

  const autoClaimedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!snackId) {
      navigate('/', { replace: true });
    }
  }, [snackId, navigate]);

  const executeClaim = useCallback(
    async (
      activeIdentity: DeviceIdentity,
      targetSnack: Snack,
      modeRestock: boolean,
      isExtraTap = false
    ) => {
      setBusyAction(true);
      setActionError(null);
      setUndoSuccessMsg(null);

      const delta = modeRestock ? 1 : -1;
      const actionType = modeRestock ? 'RESTOCK' : 'TAKE';

      const optimisticStock = Math.max(0, targetSnack.stock_count + delta);
      const optimisticApplied = optimisticStock - targetSnack.stock_count;

      if (!modeRestock && targetSnack.stock_count <= 0) {
        setBusyAction(false);
        setActionError('Cabinet shows 0 left — toggle Restock Mode below if you just refilled it.');
        triggerHaptic(40);
        return;
      }

      setSnack({ ...targetSnack, stock_count: optimisticStock });
      setTapCountThisVisit((c) => (isExtraTap ? c + 1 : 1));
      triggerHaptic([40, 30, 40]);
      triggerCelebrationConfetti(modeRestock ? 'restock' : 'take');

      try {
        const result = await recordSnackEvent({
          snackId: targetSnack.id,
          userName: activeIdentity.userName,
          deviceId: activeIdentity.deviceId,
          changeAmount: delta,
          actionType,
        });

        setSnack(result.snack);
        setLastLog({
          log: result.log,
          appliedChange: result.appliedChange || optimisticApplied,
        });
        setUndoSecondsLeft(5);
      } catch (err) {
        setSnack(targetSnack);
        setActionError(err instanceof Error ? err.message : 'Could not log snack.');
      } finally {
        setBusyAction(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!snackId) return;

    let cancelled = false;

    fetchSnackById(snackId)
      .then((found) => {
        if (cancelled) return;
        if (!found) {
          setNotFoundError(`No snack found for NFC tag "${snackId}".`);
          setSnack(null);
          setLoading(false);
          return;
        }

        setNotFoundError(null);
        setActionError(null);
        setUndoSuccessMsg(null);
        setSnack(found);
        setLoading(false);

        const currentIdentity = getDeviceIdentity();
        if (currentIdentity) {
          const visitKey = `${snackId}:${currentIdentity.deviceId}`;
          if (autoClaimedKeyRef.current !== visitKey) {
            autoClaimedKeyRef.current = visitKey;
            void executeClaim(currentIdentity, found, getStoredRestockMode(), false);
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setNotFoundError(err instanceof Error ? err.message : 'Failed to load snack.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [snackId, executeClaim]);

  useEffect(() => {
    if (undoSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setUndoSecondsLeft((sec) => {
        if (sec <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [undoSecondsLeft]);

  const handleSaveIdentity = (name: string) => {
    const saved = saveDeviceIdentity(name);
    setIdentity(saved);

    if (snack) {
      const visitKey = `${snack.id}:${saved.deviceId}`;
      if (autoClaimedKeyRef.current !== visitKey) {
        autoClaimedKeyRef.current = visitKey;
        void executeClaim(saved, snack, restockMode, false);
      }
    }
  };

  const handleSwitchUser = () => {
    clearUserNameOnly();
    autoClaimedKeyRef.current = null;
    setIdentity(null);
  };

  const handleUndo = async () => {
    if (!lastLog || !snack || busyAction) return;
    setBusyAction(true);
    triggerHaptic(25);

    const reverseDelta = -lastLog.appliedChange;
    const prevSnack = snack;
    setSnack({ ...snack, stock_count: Math.max(0, snack.stock_count + reverseDelta) });

    try {
      const updated = await undoSnackLog({
        logId: lastLog.log.id,
        snackId: snack.id,
        reverseAmount: reverseDelta,
      });
      setSnack(updated);
      setLastLog(null);
      setUndoSecondsLeft(0);
      setTapCountThisVisit((c) => Math.max(0, c - 1));
      setUndoSuccessMsg('Tap reverted & log removed.');
    } catch (err) {
      setSnack(prevSnack);
      setActionError(err instanceof Error ? err.message : 'Failed to undo tap.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleTakeAnother = () => {
    if (!identity || !snack || busyAction) return;
    void executeClaim(identity, snack, restockMode, true);
  };

  const handleToggleRestockMode = () => {
    const next = !restockMode;
    setRestockMode(next);
    setStoredRestockMode(next);
    triggerHaptic(20);
  };

  if (loading) {
    return <TapScreenSkeleton />;
  }

  if (notFoundError || !snack) {
    return (
      <div className="min-h-dvh bg-[#09090B] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
        <div className="h-16 w-16 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-5">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h1 className="text-xl font-bold text-white">Unknown NFC Snack Tag</h1>
        <p className="mt-2 text-sm text-zinc-400">
          {notFoundError || 'This NFC sticker ID does not match any snack in TapBite.'}
        </p>
        <div className="mt-6 flex flex-col w-full gap-3">
          <Link
            to="/"
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold py-3.5 text-sm transition"
          >
            Browse All Snacks
          </Link>
          <Link
            to="/admin"
            className="w-full rounded-2xl glass-card text-zinc-200 font-semibold py-3.5 text-sm transition"
          >
            Add Snack in Admin
          </Link>
        </div>
      </div>
    );
  }

  const stockStatus = getStockStatusMeta(snack);

  const accentBgGlow = restockMode
    ? 'bg-sky-500/15 border-sky-400/30 shadow-sky-950/40'
    : 'bg-emerald-500/10 border-emerald-500/25 shadow-emerald-950/40';

  return (
    <div
      className={`min-h-dvh transition-colors duration-300 flex flex-col justify-between p-5 max-w-md mx-auto relative overflow-hidden ${
        restockMode ? 'bg-[#070B14]' : 'bg-[#09090B]'
      }`}
    >
      <div
        className={`pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full blur-[110px] opacity-35 transition-colors duration-500 ${
          restockMode ? 'bg-sky-500' : 'bg-emerald-500'
        }`}
      />

      <OnboardingModal
        isOpen={!identity}
        snackName={snack.name}
        snackEmoji={snack.emoji}
        onSave={handleSaveIdentity}
      />

      <ProductInfoModal
        snack={showProductInfo ? snack : null}
        onClose={() => setShowProductInfo(false)}
      />

      <header className="relative z-10 flex items-center justify-between pt-1">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-full glass-card px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Pantry
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowProductInfo(true)}
            className="inline-flex items-center gap-1.5 rounded-full glass-card px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white transition cursor-pointer"
          >
            <Info className="h-3.5 w-3.5 text-sky-400" />
            Info
          </button>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 rounded-full glass-card px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white transition"
            title="Admin Dashboard"
          >
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
            Admin
          </Link>
          <ModeBadge />
        </div>
      </header>

      <main className="relative z-10 my-auto py-5">
        <motion.div
          key={`${snack.id}-${tapCountThisVisit}-${restockMode}`}
          initial={{ scale: 0.94, opacity: 0.6 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 26 }}
          className={`rounded-3xl glass-card-elevated p-6 sm:p-7 flex flex-col items-center text-center shadow-2xl border ${accentBgGlow}`}
        >
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 450, damping: 18, delay: 0.05 }}
            className={`h-14 w-14 rounded-full flex items-center justify-center mb-5 shadow-lg ${
              undoSuccessMsg
                ? 'bg-zinc-800 text-zinc-300 border border-white/10'
                : restockMode
                  ? 'bg-sky-500 text-zinc-950 shadow-sky-500/30'
                  : 'bg-emerald-500 text-zinc-950 shadow-emerald-500/30'
            }`}
          >
            {undoSuccessMsg ? (
              <RotateCcw className="h-6 w-6" />
            ) : restockMode ? (
              <PackagePlus className="h-7 w-7 stroke-[2.5]" />
            ) : (
              <Check className="h-7 w-7 stroke-[3]" />
            )}
          </motion.div>

          <SnackAvatar snack={snack} size="xl" className="mb-4" />

          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            {snack.name}
          </h1>

          {snack.tags && snack.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {snack.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full bg-zinc-900/90 border border-white/10 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <p className="mt-2 text-sm font-medium text-zinc-300">
            {undoSuccessMsg ? (
              <span className="text-amber-300">{undoSuccessMsg}</span>
            ) : identity ? (
              restockMode ? (
                <span>
                  Restocked <span className="text-sky-300 font-bold">+1 {snack.name}</span> by{' '}
                  <span className="text-white font-semibold">{identity.userName}</span>!
                </span>
              ) : (
                <span>
                  Got it, <span className="text-emerald-300 font-bold">{identity.userName}</span>! Enjoy your{' '}
                  <span className="text-white font-semibold">{snack.name}</span>!
                  {tapCountThisVisit > 1 && (
                    <span className="ml-1.5 text-xs text-zinc-400">({tapCountThisVisit}x logged)</span>
                  )}
                </span>
              )
            ) : (
              'Waiting for device name...'
            )}
          </p>

          <div className="mt-5">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold border ${stockStatus.pillClass}`}
            >
              <span className={`h-2 w-2 rounded-full ${stockStatus.dotClass}`} />
              {snack.stock_count} left &bull; {stockStatus.label}
            </span>
          </div>

          {actionError && (
            <div className="mt-4 w-full rounded-2xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              {actionError}
            </div>
          )}
        </motion.div>
      </main>

      <footer className="relative z-10 space-y-3 pb-2">
        <AnimatePresence>
          {undoSecondsLeft > 0 && lastLog && (
            <motion.button
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              type="button"
              disabled={busyAction}
              onClick={handleUndo}
              className="w-full rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 font-bold text-sm py-3.5 px-4 flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Oops / Undo ({undoSecondsLeft}s)
            </motion.button>
          )}
        </AnimatePresence>

        <button
          type="button"
          disabled={!identity || busyAction}
          onClick={handleTakeAnother}
          className={`w-full rounded-2xl font-bold text-base py-4 px-5 flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition cursor-pointer disabled:opacity-50 ${
            restockMode
              ? 'bg-sky-500 hover:bg-sky-400 text-zinc-950 shadow-sky-500/25'
              : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-emerald-500/25'
          }`}
        >
          <Plus className="h-5 w-5 stroke-[2.5]" />
          {restockMode ? 'Restock Another (+1)' : 'Take Another (+1)'}
        </button>

        <div
          role="button"
          tabIndex={0}
          onClick={handleToggleRestockMode}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleToggleRestockMode();
            }
          }}
          className={`w-full rounded-2xl px-4 py-3.5 border flex items-center justify-between transition cursor-pointer select-none ${
            restockMode
              ? 'bg-sky-500/15 border-sky-400/40'
              : 'glass-card hover:bg-zinc-900/90'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center transition ${
                restockMode ? 'bg-sky-500 text-zinc-950' : 'bg-zinc-800 text-zinc-400'
              }`}
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="text-left">
              <p className="text-sm font-semibold text-white">Restock Mode</p>
              <p className="text-[11px] text-zinc-400">
                {restockMode
                  ? 'Active: NFC taps add +1 to stock'
                  : 'Flip on when unloading groceries'}
              </p>
            </div>
          </div>

          <div
            className={`w-12 h-7 rounded-full p-1 transition-colors ${
              restockMode ? 'bg-sky-500' : 'bg-zinc-700'
            }`}
          >
            <motion.div
              layout
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className={`h-5 w-5 rounded-full bg-white shadow ${
                restockMode ? 'ml-auto' : 'ml-0'
              }`}
            />
          </div>
        </div>

        {identity && (
          <div className="pt-1 flex items-center justify-center">
            <button
              type="button"
              onClick={handleSwitchUser}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition cursor-pointer py-1"
            >
              <UserRoundCheck className="h-3.5 w-3.5" />
              Not {identity.userName}? <span className="underline">Switch user</span>
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
