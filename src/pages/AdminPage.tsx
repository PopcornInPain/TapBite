import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowUpDown,
  Check,
  ClipboardCheck,
  Copy,
  Flame,
  Info,
  LogOut,
  Minus,
  Nfc,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Tag,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { GhostAuditModal } from '../components/GhostAuditModal';
import { ModeBadge } from '../components/ModeBadge';
import { PinPad } from '../components/PinPad';
import { ProductInfoModal } from '../components/ProductInfoModal';
import { SnackAvatar } from '../components/SnackAvatar';
import { SnackFormModal } from '../components/SnackFormModal';
import {
  buildAdminTagUrl,
  buildDoorGridUrl,
  buildNfcTapUrl,
  formatRelativeTime,
  getStockStatusMeta,
  sortSnacks,
  triggerHaptic,
} from '../lib/feedback';
import {
  getOrCreateDeviceId,
  isAdminSessionUnlocked,
  setAdminSessionUnlocked,
} from '../lib/identity';
import { clearSecurityAlerts, fetchSecurityAlerts } from '../lib/security';
import {
  createSnack,
  deleteSnack,
  fetchLogs,
  fetchSnacks,
  recordSnackEvent,
  resetDemoData,
  updateSnack,
} from '../lib/store';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuditDiscrepancy,
  LeaderboardEntry,
  SecurityAlert,
  Snack,
  SnackInput,
  SnackLog,
  SortOption,
} from '../types';

export function AdminPage() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isAdminSessionUnlocked());
  const [snacks, setSnacks] = useState<Snack[]>([]);
  const [logs, setLogs] = useState<SnackLog[]>([]);
  const [securityAlerts, setSecurityAlerts] = useState<SecurityAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingSnack, setEditingSnack] = useState<Snack | null>(null);
  const [infoSnack, setInfoSnack] = useState<Snack | null>(null);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditAlertBanner, setAuditAlertBanner] = useState<string[]>([]);

  const [sortBy, setSortBy] = useState<SortOption>('az');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');

  const [nowTs, setNowTs] = useState(() => Date.now());

  const loadData = useCallback(async () => {
    try {
      const [snacksData, logsData, alertsData] = await Promise.all([
        fetchSnacks(),
        fetchLogs(80),
        fetchSecurityAlerts(),
      ]);
      setSnacks(snacksData);
      setLogs(logsData);
      setSecurityAlerts(alertsData);
      setError(null);
      setNowTs(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    Promise.all([fetchSnacks(), fetchLogs(80), fetchSecurityAlerts()])
      .then(([snacksData, logsData, alertsData]) => {
        if (!active) return;
        setSnacks(snacksData);
        setLogs(logsData);
        setSecurityAlerts(alertsData);
        setError(null);
        setNowTs(Date.now());
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked || !isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('tapbite-admin-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'snacks' }, () => {
        void loadData();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'logs' }, () => {
        void loadData();
      })
      .subscribe();

    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [unlocked, loadData]);

  const snackMap = useMemo(() => {
    const map = new Map<string, Snack>();
    for (const s of snacks) map.set(s.id, s);
    return map;
  }, [snacks]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const s of snacks) {
      for (const t of s.tags ?? []) {
        set.add(t);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [snacks]);

  const sortedSnacks = useMemo(() => {
    const filtered =
      selectedTag === 'ALL'
        ? snacks
        : snacks.filter((s) =>
            (s.tags ?? []).some((t) => t.toLowerCase() === selectedTag.toLowerCase())
          );
    return sortSnacks(filtered, sortBy);
  }, [snacks, selectedTag, sortBy]);

  const leaderboard = useMemo<LeaderboardEntry[]>(() => {
    const sevenDaysAgo = nowTs - 7 * 24 * 60 * 60 * 1000;
    const userMap = new Map<string, { total: number; countsBySnack: Map<string, number> }>();

    for (const log of logs) {
      if (log.action_type !== 'TAKE') continue;
      if (new Date(log.created_at).getTime() < sevenDaysAgo) continue;

      const qty = Math.abs(log.change_amount);
      const current = userMap.get(log.user_name) ?? {
        total: 0,
        countsBySnack: new Map<string, number>(),
      };
      current.total += qty;
      current.countsBySnack.set(
        log.snack_id,
        (current.countsBySnack.get(log.snack_id) ?? 0) + qty
      );
      userMap.set(log.user_name, current);
    }

    return Array.from(userMap.entries())
      .map(([userName, data]) => {
        let topSnackId = '';
        let topCount = -1;
        for (const [sId, count] of data.countsBySnack.entries()) {
          if (count > topCount) {
            topCount = count;
            topSnackId = sId;
          }
        }
        return {
          userName,
          totalTaken: data.total,
          topSnackEmoji: snackMap.get(topSnackId)?.emoji ?? '🍿',
        };
      })
      .sort((a, b) => b.totalTaken - a.totalTaken)
      .slice(0, 6);
  }, [logs, snackMap, nowTs]);

  const lowStockCount = useMemo(
    () => snacks.filter((s) => s.stock_count <= s.low_stock_threshold).length,
    [snacks]
  );

  const totalUnits = useMemo(
    () => snacks.reduce((acc, s) => acc + s.stock_count, 0),
    [snacks]
  );

  if (!unlocked) {
    return (
      <PinPad
        onSuccess={() => {
          setAdminSessionUnlocked(true);
          setUnlocked(true);
        }}
      />
    );
  }

  const handleQuickAdjust = async (snack: Snack, delta: number) => {
    if (delta < 0 && snack.stock_count === 0) return;
    triggerHaptic(18);

    setSnacks((prev) =>
      prev.map((s) =>
        s.id === snack.id
          ? { ...s, stock_count: Math.max(0, s.stock_count + delta) }
          : s
      )
    );

    try {
      const result = await recordSnackEvent({
        snackId: snack.id,
        userName: 'Admin',
        deviceId: getOrCreateDeviceId(),
        changeAmount: delta,
        actionType: delta > 0 ? 'RESTOCK' : 'TAKE',
      });
      setSnacks((prev) => prev.map((s) => (s.id === snack.id ? result.snack : s)));
      setLogs((prev) => [result.log, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust stock');
      void loadData();
    }
  };

  const handleCopyUrl = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      triggerHaptic(22);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      window.prompt('Copy NFC Tag URL:', url);
    }
  };

  const handleCopyNfcUrl = async (snackId: string) => {
    await handleCopyUrl(snackId, buildNfcTapUrl(snackId));
  };

  const handleClearSecurityAlerts = async () => {
    await clearSecurityAlerts();
    setSecurityAlerts([]);
  };

  const handleSaveSnack = async (input: SnackInput, isEdit: boolean) => {
    if (isEdit) {
      const { id: targetId, ...rest } = input;
      const updated = await updateSnack(targetId, rest);
      setSnacks((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } else {
      const created = await createSnack(input);
      setSnacks((prev) => [...prev, created]);
    }
  };

  const handleDeleteSnack = async (snack: Snack) => {
    if (!window.confirm(`Remove "${snack.name}" and its NFC tag from TapBite?`)) return;
    triggerHaptic(30);
    await deleteSnack(snack.id);
    setSnacks((prev) => prev.filter((s) => s.id !== snack.id));
    setLogs((prev) => prev.filter((l) => l.snack_id !== snack.id));
  };

  const handleCommitAudit = async (discrepancies: AuditDiscrepancy[]) => {
    const deviceId = getOrCreateDeviceId();
    const missingMessages: string[] = [];

    for (const item of discrepancies) {
      if (item.delta < 0) {
        missingMessages.push(
          `⚠️ Unlogged Missing Stock: ${Math.abs(item.delta)}x ${item.snack.name}`
        );
      }

      await recordSnackEvent({
        snackId: item.snack.id,
        userName: 'Shelf Audit',
        deviceId,
        changeAmount: item.delta,
        actionType: item.delta < 0 ? 'AUDIT_LOSS' : 'RESTOCK',
      });
    }

    setAuditAlertBanner(missingMessages);
    await loadData();
  };

  const handleResetDemo = () => {
    if (isSupabaseConfigured) return;
    resetDemoData();
    setAuditAlertBanner([]);
    void loadData();
  };

  const handleLock = () => {
    setAdminSessionUnlocked(false);
    setUnlocked(false);
  };

  return (
    <div className="min-h-dvh bg-[#09090B] text-zinc-100 pb-20">
      <SnackFormModal
        key={`${showFormModal ? 'open' : 'closed'}-${editingSnack?.id ?? 'new'}`}
        isOpen={showFormModal}
        editingSnack={editingSnack}
        existingTags={allTags}
        onClose={() => {
          setShowFormModal(false);
          setEditingSnack(null);
        }}
        onSave={handleSaveSnack}
      />

      <ProductInfoModal snack={infoSnack} onClose={() => setInfoSnack(null)} />

      <GhostAuditModal
        key={snacks.map((s) => `${s.id}:${s.stock_count}`).join(',')}
        isOpen={showAuditModal}
        snacks={snacks}
        onClose={() => setShowAuditModal(false)}
        onCommitAudit={handleCommitAudit}
      />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#09090B]/85 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="h-9 w-9 rounded-xl glass-card flex items-center justify-center text-zinc-300 hover:text-white transition"
              aria-label="Back to Pantry"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-base font-extrabold text-white leading-none">
                TapBite Admin
              </h1>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Inventory, Tags, Product Info &amp; Audit
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ModeBadge />
            <button
              type="button"
              onClick={() => void loadData()}
              className="h-9 w-9 rounded-xl glass-card flex items-center justify-center text-zinc-300 hover:text-white transition cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleLock}
              className="h-9 w-9 rounded-xl glass-card flex items-center justify-center text-zinc-400 hover:text-rose-400 transition cursor-pointer"
              title="Lock Admin"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-5 space-y-6">
        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-4 text-sm text-rose-300">
            {error}
          </div>
        )}

        {auditAlertBanner.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-rose-500/15 border border-rose-500/40 p-4 space-y-1.5"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Ghost Audit Discrepancy Logged
              </span>
              <button
                type="button"
                onClick={() => setAuditAlertBanner([])}
                className="text-xs text-rose-300/70 hover:text-rose-200 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
            {auditAlertBanner.map((msg, i) => (
              <p key={i} className="text-sm font-semibold text-rose-200">
                {msg}
              </p>
            ))}
          </motion.div>
        )}

        <section className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl glass-card p-3.5">
            <p className="text-[11px] text-zinc-400">Total Units</p>
            <p className="mt-1 text-2xl font-extrabold text-white">{totalUnits}</p>
          </div>
          <div className="rounded-2xl glass-card p-3.5">
            <p className="text-[11px] text-zinc-400">Low / Out</p>
            <p
              className={`mt-1 text-2xl font-extrabold ${
                lowStockCount > 0 ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              {lowStockCount}
            </p>
          </div>
          <div className="rounded-2xl glass-card p-3.5">
            <p className="text-[11px] text-zinc-400">Events Logged</p>
            <p className="mt-1 text-2xl font-extrabold text-white">{logs.length}</p>
          </div>
        </section>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingSnack(null);
              setShowFormModal(true);
            }}
            className="flex-1 min-w-[150px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-sm py-3 px-4 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Add New Snack
          </button>

          <button
            type="button"
            onClick={() => setShowAuditModal(true)}
            className="flex-1 min-w-[150px] rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-sm py-3 px-4 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <ClipboardCheck className="h-4 w-4" />
            Audit Shelf
          </button>

          {!isSupabaseConfigured && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="rounded-2xl glass-card hover:bg-zinc-800 text-zinc-300 font-semibold text-xs py-3 px-3.5 flex items-center justify-center gap-1.5 transition cursor-pointer"
              title="Reset localStorage demo inventory & logs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo
            </button>
          )}
        </div>

        {/* Security Alerts (>3 failed PIN attempts) */}
        {securityAlerts.length > 0 && (
          <section className="rounded-2xl bg-rose-500/12 border border-rose-500/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
                <ShieldAlert className="h-4 w-4" />
                PIN Intrusion Alerts ({securityAlerts.length})
              </span>
              <button
                type="button"
                onClick={() => void handleClearSecurityAlerts()}
                className="text-xs text-rose-300/80 hover:text-rose-200 underline cursor-pointer"
              >
                Clear Alerts
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {securityAlerts.slice(0, 5).map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-xl bg-zinc-950/70 border border-rose-500/20 px-3 py-2 text-xs text-rose-200"
                >
                  <p>{alert.details}</p>
                  <p className="text-[10px] text-rose-300/70 mt-0.5">
                    {formatRelativeTime(alert.created_at)} &bull;{' '}
                    {alert.email_sent
                      ? `Email dispatched${alert.email_target ? ` to ${alert.email_target}` : ''}`
                      : 'Logged locally/DB (configure VITE_ALERT_WEBHOOK_URL for email)'}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 2-Tag Door Setup Quick Copy */}
        <section className="rounded-2xl glass-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Nfc className="h-4 w-4 text-emerald-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                2-Tag Cabinet Door Setup (Minimal Friction)
              </h2>
            </div>
            <span className="text-[10px] text-zinc-500">Or use per-snack shelf tags below</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyUrl('__door_grid__', buildDoorGridUrl())}
              className="rounded-xl bg-zinc-950/80 hover:bg-zinc-900 border border-white/10 px-3.5 py-2.5 text-left transition cursor-pointer flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">1. Outside Door Tag (Public Grid)</p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">
                  {buildDoorGridUrl()}
                </p>
              </div>
              {copiedId === '__door_grid__' ? (
                <Check className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="h-4 w-4 text-zinc-400 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyUrl('__admin_tag__', buildAdminTagUrl())}
              className="rounded-xl bg-zinc-950/80 hover:bg-zinc-900 border border-white/10 px-3.5 py-2.5 text-left transition cursor-pointer flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">2. Inside Door Tag (Hidden Admin)</p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">
                  {buildAdminTagUrl()}
                </p>
              </div>
              {copiedId === '__admin_tag__' ? (
                <Check className="h-4 w-4 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="h-4 w-4 text-zinc-400 shrink-0" />
              )}
            </button>
          </div>
        </section>

        {/* Live Inventory Manager + Sort & Tag Filters */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
              Live Inventory &amp; NFC Tags ({sortedSnacks.length})
            </h2>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-emerald-400" />
              <select
                aria-label="Sort inventory"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-xl bg-zinc-900 border border-white/10 px-3 py-1.5 text-xs font-semibold text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              >
                <option value="az">Name: A – Z</option>
                <option value="za">Name: Z – A</option>
                <option value="stock-asc">Stock: Ascending</option>
                <option value="stock-desc">Stock: Descending</option>
              </select>
            </div>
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
                All Tags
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

          {loading ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-2xl bg-zinc-900 border border-white/5" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sortedSnacks.map((snack) => {
                const status = getStockStatusMeta(snack);
                const isCopied = copiedId === snack.id;
                const hasProductInfo = Boolean(
                  snack.nutrition_facts ||
                    snack.nutrition_image_url ||
                    snack.ingredients ||
                    snack.remarks
                );

                return (
                  <div
                    key={snack.id}
                    className={`rounded-2xl glass-card p-4 flex flex-col justify-between gap-3.5 border ${status.borderClass}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <SnackAvatar snack={snack} size="md" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white truncate">
                            {snack.name}
                          </h3>
                          <p className="text-[11px] font-mono text-zinc-500 truncate">
                            ?snack={snack.id}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${status.pillClass}`}
                            >
                              {status.label}
                            </span>
                            <span className="text-[10px] text-zinc-500 font-mono">
                              L:{snack.low_stock_threshold} / H:{snack.high_stock_threshold}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setInfoSnack(snack)}
                          className={`h-8 w-8 rounded-lg flex items-center justify-center transition cursor-pointer ${
                            hasProductInfo
                              ? 'text-sky-400 hover:bg-sky-500/10'
                              : 'text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800'
                          }`}
                          title="View Product Info"
                        >
                          <Info className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSnack(snack);
                            setShowFormModal(true);
                          }}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition cursor-pointer"
                          title="Edit snack, icon, tags & product info"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSnack(snack)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                          title="Delete snack"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Custom Tags */}
                    {snack.tags && snack.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {snack.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-zinc-900 border border-white/8 px-2 py-0.5 text-[10px] font-medium text-zinc-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Controls row */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                      <div className="flex items-center gap-1.5 bg-zinc-950/90 border border-white/10 rounded-xl p-1">
                        <button
                          type="button"
                          disabled={snack.stock_count === 0}
                          onClick={() => void handleQuickAdjust(snack, -1)}
                          className="h-8 w-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 flex items-center justify-center text-zinc-200 transition cursor-pointer"
                          aria-label={`Decrease ${snack.name}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm font-bold text-white">
                          {snack.stock_count}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleQuickAdjust(snack, 1)}
                          className="h-8 w-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 flex items-center justify-center text-emerald-400 transition cursor-pointer"
                          aria-label={`Increase ${snack.name}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleCopyNfcUrl(snack.id)}
                        className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 border transition cursor-pointer ${
                          isCopied
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                            : 'bg-zinc-900 hover:bg-zinc-800 border-white/10 text-zinc-300'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copied URL!
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy NFC Tag URL
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Leaderboard + Activity Feed */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl glass-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">Snack Leaderboard</h2>
              </div>
              <span className="text-[11px] text-zinc-500">This week</span>
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                No snacks claimed in the last 7 days.
              </p>
            ) : (
              <div className="space-y-2">
                {leaderboard.map((entry, idx) => {
                  const maxVal = leaderboard[0]?.totalTaken || 1;
                  const pct = Math.max(14, Math.round((entry.totalTaken / maxVal) * 100));

                  return (
                    <div
                      key={entry.userName}
                      className="rounded-xl bg-zinc-950/70 border border-white/5 p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 font-semibold text-zinc-200">
                          <span
                            className={`h-5 w-5 rounded-md flex items-center justify-center text-[11px] font-bold ${
                              idx === 0
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                                : idx === 1
                                  ? 'bg-zinc-700/50 text-zinc-200'
                                  : 'bg-zinc-900 text-zinc-400'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span>{entry.userName}</span>
                          <span title="Top snack">{entry.topSnackEmoji}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-400">
                          <Flame className="h-3 w-3 text-amber-400" />
                          {entry.totalTaken}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${
                            idx === 0 ? 'bg-amber-400' : 'bg-emerald-500/80'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl glass-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-bold text-white">Live Activity Feed</h2>
              </div>
              <span className="text-[11px] text-zinc-500">Latest</span>
            </div>

            {logs.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">No events recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {logs.slice(0, 25).map((log) => {
                  const s = snackMap.get(log.snack_id);
                  const snackLabel = s ? s.name : log.snack_id;
                  const emoji = s?.emoji ?? '🍿';
                  const qty = Math.abs(log.change_amount);

                  let verb = 'took';
                  let badgeColor = 'text-emerald-400';
                  if (log.action_type === 'RESTOCK') {
                    verb = 'restocked';
                    badgeColor = 'text-sky-400';
                  } else if (log.action_type === 'AUDIT_LOSS') {
                    verb = 'audit loss';
                    badgeColor = 'text-rose-400';
                  }

                  return (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl bg-zinc-950/65 border border-white/5 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-lg shrink-0">{emoji}</span>
                        <div className="min-w-0">
                          <p className="text-xs text-zinc-200 truncate">
                            <span className="font-semibold text-white">{log.user_name}</span>{' '}
                            <span className={badgeColor}>{verb}</span>{' '}
                            <span className="font-mono font-semibold">{qty}x</span> {snackLabel}
                          </p>
                          <p className="text-[10px] text-zinc-500">
                            {formatRelativeTime(log.created_at)} &bull; Device{' '}
                            <span className="font-mono text-zinc-400">
                              #{log.device_id.slice(-4)}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
