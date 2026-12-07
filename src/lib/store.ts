import type { ActionType, Snack, SnackInput, SnackLog } from '../types';
import { generateUUID } from './identity';
import { isSupabaseConfigured, supabase } from './supabase';

const DEMO_SNACKS_KEY = 'tapbite_demo_snacks_v2';
const DEMO_LOGS_KEY = 'tapbite_demo_logs_v2';
const LEGACY_SNACKS_KEY = 'snackvault_demo_snacks_v1';
const LEGACY_LOGS_KEY = 'snackvault_demo_logs_v1';

const nowIso = () => new Date().toISOString();
const minsAgoIso = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();

const SEED_SNACKS: Snack[] = [
  {
    id: 'oreo',
    name: 'Oreo Pack',
    emoji: '🍪',
    image_url: null,
    stock_count: 8,
    low_stock_threshold: 3,
    high_stock_threshold: 8,
    tags: ['Sweet', 'Biscuits'],
    nutrition_facts: 'Serving size: 3 cookies (34g) | Calories: 160 kcal | Sugar: 14g | Fat: 7g',
    nutrition_image_url: null,
    ingredients:
      'Unbleached enriched flour, sugar, palm and/or canola oil, cocoa, high fructose corn syrup, leavening, soy lecithin.',
    remarks: 'Contains wheat and soy. Halal certified.',
    updated_at: minsAgoIso(12),
  },
  {
    id: 'maggi-cups',
    name: 'Maggi Cups',
    emoji: '🍜',
    image_url: null,
    stock_count: 6,
    low_stock_threshold: 3,
    high_stock_threshold: 8,
    tags: ['Savory', 'Hot Meal'],
    nutrition_facts: 'Serving size: 1 cup (59g) | Calories: 260 kcal | Protein: 5.5g | Sodium: 980mg',
    nutrition_image_url: null,
    ingredients: 'Wheat flour, palm oil, salt, spices, dehydrated vegetables, flavor enhancers.',
    remarks: 'Add boiling water to fill line and wait 3 mins. Contains gluten.',
    updated_at: minsAgoIso(40),
  },
  {
    id: 'pocky',
    name: 'Pocky Chocolate',
    emoji: '🥢',
    image_url: null,
    stock_count: 5,
    low_stock_threshold: 2,
    high_stock_threshold: 7,
    tags: ['Sweet', 'Biscuits'],
    nutrition_facts: 'Serving size: 1 pack (47g) | Calories: 230 kcal | Sugar: 17g | Fat: 10g',
    nutrition_image_url: null,
    ingredients:
      'Wheat flour, sugar, vegetable oil, cocoa mass, whole milk powder, shortening, soy lecithin.',
    remarks: 'Contains wheat, milk, and soy.',
    updated_at: minsAgoIso(95),
  },
  {
    id: 'milo-box',
    name: 'Milo Box',
    emoji: '🧃',
    image_url: null,
    stock_count: 10,
    low_stock_threshold: 4,
    high_stock_threshold: 9,
    tags: ['Beverage', 'Chocolate'],
    nutrition_facts: 'Serving size: 1 pack (200ml) | Calories: 130 kcal | Protein: 4.2g | Calcium: 180mg',
    nutrition_image_url: null,
    ingredients:
      'Water, skimmed milk powder, malt extract (barley), sugar, cocoa, palm olein, vitamins and minerals.',
    remarks: 'Best served chilled. Shake well before drinking.',
    updated_at: minsAgoIso(180),
  },
  {
    id: 'lays',
    name: "Lay's Classic",
    emoji: '🥔',
    image_url: null,
    stock_count: 2,
    low_stock_threshold: 3,
    high_stock_threshold: 8,
    tags: ['Savory', 'Chips'],
    nutrition_facts: 'Serving size: 1 bag (28g) | Calories: 160 kcal | Fat: 10g | Sodium: 170mg',
    nutrition_image_url: null,
    ingredients: 'Potatoes, vegetable oil (sunflower, corn, and/or canola oil), salt.',
    remarks: 'Gluten-free.',
    updated_at: minsAgoIso(240),
  },
];

const SEED_LOGS: SnackLog[] = [
  {
    id: 'seed-log-1',
    snack_id: 'oreo',
    user_name: 'Alex',
    device_id: 'demo-device-alex',
    change_amount: -1,
    action_type: 'TAKE',
    created_at: minsAgoIso(12),
  },
  {
    id: 'seed-log-2',
    snack_id: 'maggi-cups',
    user_name: 'Maya',
    device_id: 'demo-device-maya',
    change_amount: -1,
    action_type: 'TAKE',
    created_at: minsAgoIso(40),
  },
  {
    id: 'seed-log-3',
    snack_id: 'oreo',
    user_name: 'Alex',
    device_id: 'demo-device-alex',
    change_amount: -1,
    action_type: 'TAKE',
    created_at: minsAgoIso(85),
  },
  {
    id: 'seed-log-4',
    snack_id: 'pocky',
    user_name: 'Jordan',
    device_id: 'demo-device-jordan',
    change_amount: -1,
    action_type: 'TAKE',
    created_at: minsAgoIso(130),
  },
  {
    id: 'seed-log-5',
    snack_id: 'lays',
    user_name: 'Maya',
    device_id: 'demo-device-maya',
    change_amount: -1,
    action_type: 'TAKE',
    created_at: minsAgoIso(240),
  },
  {
    id: 'seed-log-6',
    snack_id: 'milo-box',
    user_name: 'Pantry Admin',
    device_id: 'demo-device-admin',
    change_amount: 6,
    action_type: 'RESTOCK',
    created_at: minsAgoIso(420),
  },
];

function normalizeSnack(raw: Partial<Snack> & { id: string; name: string }): Snack {
  const low = Math.max(0, Number(raw.low_stock_threshold ?? 3));
  const high = Math.max(low + 1, Number(raw.high_stock_threshold ?? 8));
  return {
    id: raw.id,
    name: raw.name,
    emoji: raw.emoji || '🍿',
    image_url: raw.image_url ?? null,
    stock_count: Math.max(0, Number(raw.stock_count ?? 0)),
    low_stock_threshold: low,
    high_stock_threshold: high,
    tags: Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
      : [],
    nutrition_facts: raw.nutrition_facts ?? null,
    nutrition_image_url: raw.nutrition_image_url ?? null,
    ingredients: raw.ingredients ?? null,
    remarks: raw.remarks ?? null,
    updated_at: raw.updated_at || nowIso(),
  };
}

function readDemoSnacks(): Snack[] {
  const raw =
    localStorage.getItem(DEMO_SNACKS_KEY) ?? localStorage.getItem(LEGACY_SNACKS_KEY);
  if (!raw) {
    localStorage.setItem(DEMO_SNACKS_KEY, JSON.stringify(SEED_SNACKS));
    return [...SEED_SNACKS];
  }
  try {
    const parsed = JSON.parse(raw) as Array<Partial<Snack> & { id: string; name: string }>;
    const normalized = parsed.map((item) => {
      const seedMatch = SEED_SNACKS.find((s) => s.id === item.id);
      return normalizeSnack({
        ...seedMatch,
        ...item,
      });
    });
    localStorage.setItem(DEMO_SNACKS_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    localStorage.setItem(DEMO_SNACKS_KEY, JSON.stringify(SEED_SNACKS));
    return [...SEED_SNACKS];
  }
}

function writeDemoSnacks(snacks: Snack[]): void {
  localStorage.setItem(DEMO_SNACKS_KEY, JSON.stringify(snacks));
}

function readDemoLogs(): SnackLog[] {
  const raw = localStorage.getItem(DEMO_LOGS_KEY) ?? localStorage.getItem(LEGACY_LOGS_KEY);
  if (!raw) {
    localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(SEED_LOGS));
    return [...SEED_LOGS];
  }
  try {
    return JSON.parse(raw) as SnackLog[];
  } catch {
    localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(SEED_LOGS));
    return [...SEED_LOGS];
  }
}

function writeDemoLogs(logs: SnackLog[]): void {
  localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(logs));
}

export async function fetchSnacks(): Promise<Snack[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('snacks')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw new Error(error.message);
    return ((data ?? []) as Array<Partial<Snack> & { id: string; name: string }>).map(
      normalizeSnack
    );
  }

  return readDemoSnacks().sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchSnackById(snackId: string): Promise<Snack | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('snacks')
      .select('*')
      .eq('id', snackId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    return data
      ? normalizeSnack(data as Partial<Snack> & { id: string; name: string })
      : null;
  }

  const snacks = readDemoSnacks();
  return snacks.find((s) => s.id === snackId) ?? null;
}

export async function fetchLogs(limit = 60): Promise<SnackLog[]> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw new Error(error.message);
    return (data ?? []) as SnackLog[];
  }

  return readDemoLogs()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}

export interface RecordEventResult {
  snack: Snack;
  log: SnackLog;
  appliedChange: number;
}

export async function recordSnackEvent(params: {
  snackId: string;
  userName: string;
  deviceId: string;
  changeAmount: number;
  actionType: ActionType;
}): Promise<RecordEventResult> {
  const { snackId, userName, deviceId, changeAmount, actionType } = params;

  if (isSupabaseConfigured && supabase) {
    const existing = await fetchSnackById(snackId);
    if (!existing) {
      throw new Error(`Snack "${snackId}" does not exist in inventory.`);
    }

    const targetStock = Math.max(0, existing.stock_count + changeAmount);
    const actualDelta = targetStock - existing.stock_count;

    const { data: rpcData, error: rpcError } = await supabase.rpc('record_snack_event', {
      p_snack_id: snackId,
      p_user_name: userName,
      p_device_id: deviceId,
      p_change_amount: changeAmount,
      p_action_type: actionType,
    });

    if (!rpcError && rpcData && Array.isArray(rpcData) && rpcData[0]) {
      const row = rpcData[0] as {
        snack_id: string;
        new_stock_count: number;
        log_id: string;
        created_at: string;
      };
      return {
        snack: {
          ...existing,
          stock_count: row.new_stock_count,
          updated_at: row.created_at,
        },
        log: {
          id: row.log_id,
          snack_id: snackId,
          user_name: userName,
          device_id: deviceId,
          change_amount: changeAmount,
          action_type: actionType,
          created_at: row.created_at,
        },
        appliedChange: actualDelta,
      };
    }

    const { data: updatedSnack, error: updateError } = await supabase
      .from('snacks')
      .update({ stock_count: targetStock })
      .eq('id', snackId)
      .select()
      .single();

    if (updateError) throw new Error(updateError.message);

    const { data: insertedLog, error: logError } = await supabase
      .from('logs')
      .insert({
        snack_id: snackId,
        user_name: userName,
        device_id: deviceId,
        change_amount: changeAmount,
        action_type: actionType,
      })
      .select()
      .single();

    if (logError) throw new Error(logError.message);

    return {
      snack: normalizeSnack(updatedSnack as Partial<Snack> & { id: string; name: string }),
      log: insertedLog as SnackLog,
      appliedChange: actualDelta,
    };
  }

  const snacks = readDemoSnacks();
  const idx = snacks.findIndex((s) => s.id === snackId);
  if (idx === -1) {
    throw new Error(`Snack "${snackId}" does not exist in inventory.`);
  }

  const current = snacks[idx];
  const nextStock = Math.max(0, current.stock_count + changeAmount);
  const actualDelta = nextStock - current.stock_count;
  const updated: Snack = {
    ...current,
    stock_count: nextStock,
    updated_at: nowIso(),
  };

  snacks[idx] = updated;
  writeDemoSnacks(snacks);

  const newLog: SnackLog = {
    id: generateUUID(),
    snack_id: snackId,
    user_name: userName,
    device_id: deviceId,
    change_amount: changeAmount,
    action_type: actionType,
    created_at: nowIso(),
  };

  const logs = readDemoLogs();
  logs.unshift(newLog);
  writeDemoLogs(logs);

  return {
    snack: updated,
    log: newLog,
    appliedChange: actualDelta,
  };
}

export async function undoSnackLog(params: {
  logId: string;
  snackId: string;
  reverseAmount: number;
}): Promise<Snack> {
  const { logId, snackId, reverseAmount } = params;

  if (isSupabaseConfigured && supabase) {
    const existing = await fetchSnackById(snackId);
    if (!existing) throw new Error('Snack not found');

    const restoredStock = Math.max(0, existing.stock_count + reverseAmount);

    const { data: updatedSnack, error: updateError } = await supabase
      .from('snacks')
      .update({ stock_count: restoredStock })
      .eq('id', snackId)
      .select()
      .single();

    if (updateError) throw new Error(updateError.message);

    const { error: deleteError } = await supabase.from('logs').delete().eq('id', logId);
    if (deleteError) throw new Error(deleteError.message);

    return normalizeSnack(updatedSnack as Partial<Snack> & { id: string; name: string });
  }

  const snacks = readDemoSnacks();
  const idx = snacks.findIndex((s) => s.id === snackId);
  if (idx === -1) throw new Error('Snack not found');

  const updated: Snack = {
    ...snacks[idx],
    stock_count: Math.max(0, snacks[idx].stock_count + reverseAmount),
    updated_at: nowIso(),
  };
  snacks[idx] = updated;
  writeDemoSnacks(snacks);

  const logs = readDemoLogs().filter((l) => l.id !== logId);
  writeDemoLogs(logs);

  return updated;
}

export async function createSnack(input: SnackInput): Promise<Snack> {
  const cleanId = input.id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!cleanId) {
    throw new Error('Please enter a valid snack slug ID (letters/numbers).');
  }

  const low = Math.max(0, Math.floor(input.low_stock_threshold));
  const high = Math.max(low + 1, Math.floor(input.high_stock_threshold));
  const tags = Array.from(
    new Set((input.tags ?? []).map((t) => t.trim()).filter(Boolean))
  );

  const payload = {
    id: cleanId,
    name: input.name.trim(),
    emoji: input.emoji.trim() || '🍿',
    image_url: input.image_url?.trim() || null,
    stock_count: Math.max(0, Math.floor(input.stock_count)),
    low_stock_threshold: low,
    high_stock_threshold: high,
    tags,
    nutrition_facts: input.nutrition_facts?.trim() || null,
    nutrition_image_url: input.nutrition_image_url?.trim() || null,
    ingredients: input.ingredients?.trim() || null,
    remarks: input.remarks?.trim() || null,
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('snacks')
      .insert(payload)
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error(`A snack with ID "${cleanId}" already exists.`);
      }
      throw new Error(error.message);
    }

    return normalizeSnack(data as Partial<Snack> & { id: string; name: string });
  }

  const snacks = readDemoSnacks();
  if (snacks.some((s) => s.id === cleanId)) {
    throw new Error(`A snack with ID "${cleanId}" already exists.`);
  }

  const created: Snack = {
    ...payload,
    updated_at: nowIso(),
  };
  snacks.push(created);
  writeDemoSnacks(snacks);
  return created;
}

export async function updateSnack(
  snackId: string,
  updates: Omit<SnackInput, 'id'>
): Promise<Snack> {
  const low = Math.max(0, Math.floor(updates.low_stock_threshold));
  const high = Math.max(low + 1, Math.floor(updates.high_stock_threshold));
  const tags = Array.from(
    new Set((updates.tags ?? []).map((t) => t.trim()).filter(Boolean))
  );

  const payload = {
    name: updates.name.trim(),
    emoji: updates.emoji.trim() || '🍿',
    image_url: updates.image_url?.trim() || null,
    stock_count: Math.max(0, Math.floor(updates.stock_count)),
    low_stock_threshold: low,
    high_stock_threshold: high,
    tags,
    nutrition_facts: updates.nutrition_facts?.trim() || null,
    nutrition_image_url: updates.nutrition_image_url?.trim() || null,
    ingredients: updates.ingredients?.trim() || null,
    remarks: updates.remarks?.trim() || null,
  };

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('snacks')
      .update(payload)
      .eq('id', snackId)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return normalizeSnack(data as Partial<Snack> & { id: string; name: string });
  }

  const snacks = readDemoSnacks();
  const idx = snacks.findIndex((s) => s.id === snackId);
  if (idx === -1) throw new Error(`Snack "${snackId}" not found.`);

  const updated: Snack = {
    ...snacks[idx],
    ...payload,
    updated_at: nowIso(),
  };
  snacks[idx] = updated;
  writeDemoSnacks(snacks);
  return updated;
}

export async function deleteSnack(snackId: string): Promise<void> {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('snacks').delete().eq('id', snackId);
    if (error) throw new Error(error.message);
    return;
  }

  const snacks = readDemoSnacks().filter((s) => s.id !== snackId);
  writeDemoSnacks(snacks);
  const logs = readDemoLogs().filter((l) => l.snack_id !== snackId);
  writeDemoLogs(logs);
}

export function resetDemoData(): void {
  if (isSupabaseConfigured) return;
  localStorage.setItem(DEMO_SNACKS_KEY, JSON.stringify(SEED_SNACKS));
  localStorage.setItem(DEMO_LOGS_KEY, JSON.stringify(SEED_LOGS));
}
