import confetti from 'canvas-confetti';
import type { Snack, SortOption, StockLevel } from '../types';

export function triggerHaptic(pattern: number | number[] = [40, 30, 40]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

export function triggerCelebrationConfetti(mode: 'take' | 'restock' = 'take'): void {
  const colors =
    mode === 'restock'
      ? ['#38BDF8', '#3B82F6', '#60A5FA', '#E0F2FE']
      : ['#10B981', '#34D399', '#F59E0B', '#A7F3D0'];

  confetti({
    particleCount: 55,
    spread: 68,
    origin: { y: 0.56 },
    colors,
    ticks: 160,
    scalar: 0.9,
    disableForReducedMotion: true,
  });
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffSec = Math.max(0, Math.floor(diffMs / 1000));

  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min${diffMin === 1 ? '' : 's'} ago`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hr${diffHours === 1 ? '' : 's'} ago`;

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function buildNfcTapUrl(snackId: string): string {
  if (typeof window === 'undefined') return `/tap?snack=${encodeURIComponent(snackId)}`;
  return `${window.location.origin}/tap?snack=${encodeURIComponent(snackId)}`;
}

export function buildDoorGridUrl(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}/`;
}

export function buildAdminTagUrl(): string {
  if (typeof window === 'undefined') return '/admin';
  return `${window.location.origin}/admin`;
}

export function getStockLevel(
  snack: Pick<Snack, 'stock_count' | 'low_stock_threshold' | 'high_stock_threshold'>
): StockLevel {
  if (snack.stock_count <= 0) return 'out';
  if (snack.stock_count <= snack.low_stock_threshold) return 'low';
  if (snack.stock_count >= snack.high_stock_threshold) return 'high';
  return 'enough';
}

export function getStockStatusMeta(
  snack: Pick<Snack, 'stock_count' | 'low_stock_threshold' | 'high_stock_threshold'>
): {
  level: StockLevel;
  label: string;
  pillClass: string;
  dotClass: string;
  borderClass: string;
} {
  const level = getStockLevel(snack);
  switch (level) {
    case 'out':
      return {
        level,
        label: 'Out of Stock',
        pillClass: 'bg-rose-500/15 border-rose-500/35 text-rose-300',
        dotClass: 'bg-rose-400',
        borderClass: 'border-rose-500/35',
      };
    case 'low':
      return {
        level,
        label: 'Low Stock',
        pillClass: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
        dotClass: 'bg-amber-400 animate-pulse',
        borderClass: 'border-amber-500/35',
      };
    case 'high':
      return {
        level,
        label: 'High Stock',
        pillClass: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
        dotClass: 'bg-emerald-400',
        borderClass: 'border-emerald-500/25',
      };
    case 'enough':
    default:
      return {
        level: 'enough',
        label: 'Enough Stock',
        pillClass: 'bg-sky-500/15 border-sky-500/30 text-sky-300',
        dotClass: 'bg-sky-400',
        borderClass: 'border-white/8',
      };
  }
}

export function sortSnacks(snacks: Snack[], sortBy: SortOption): Snack[] {
  const copy = [...snacks];
  switch (sortBy) {
    case 'az':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'za':
      return copy.sort((a, b) => b.name.localeCompare(a.name));
    case 'stock-asc':
      return copy.sort((a, b) =>
        a.stock_count !== b.stock_count
          ? a.stock_count - b.stock_count
          : a.name.localeCompare(b.name)
      );
    case 'stock-desc':
      return copy.sort((a, b) =>
        a.stock_count !== b.stock_count
          ? b.stock_count - a.stock_count
          : a.name.localeCompare(b.name)
      );
  }
}

export async function fileToCompressedDataUrl(
  file: File,
  maxDimension = 640,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
