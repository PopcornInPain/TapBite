-- TapBite Supabase Schema & RLS Policies
-- Run this in your Supabase SQL Editor

-- 1. Create snacks table
CREATE TABLE IF NOT EXISTS public.snacks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🍿',
  image_url TEXT,
  stock_count INTEGER NOT NULL DEFAULT 0 CHECK (stock_count >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 3 CHECK (low_stock_threshold >= 0),
  high_stock_threshold INTEGER NOT NULL DEFAULT 8 CHECK (high_stock_threshold >= 0),
  tags TEXT[] NOT NULL DEFAULT '{}',
  nutrition_facts TEXT,
  nutrition_image_url TEXT,
  ingredients TEXT,
  remarks TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe migrations if upgrading an existing TapBite/SnackVault table
ALTER TABLE public.snacks ADD COLUMN IF NOT EXISTS high_stock_threshold INTEGER NOT NULL DEFAULT 8;
ALTER TABLE public.snacks ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.snacks ADD COLUMN IF NOT EXISTS nutrition_facts TEXT;
ALTER TABLE public.snacks ADD COLUMN IF NOT EXISTS nutrition_image_url TEXT;
ALTER TABLE public.snacks ADD COLUMN IF NOT EXISTS ingredients TEXT;
ALTER TABLE public.snacks ADD COLUMN IF NOT EXISTS remarks TEXT;

-- 2. Create logs table
CREATE TABLE IF NOT EXISTS public.logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  snack_id TEXT NOT NULL REFERENCES public.snacks(id) ON DELETE CASCADE,
  user_name TEXT NOT NULL,
  device_id TEXT NOT NULL,
  change_amount INTEGER NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('TAKE', 'RESTOCK', 'AUDIT_LOSS')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Security Alerts table (logs when Admin PIN fails > 3 times)
CREATE TABLE IF NOT EXISTS public.security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL,
  known_user_name TEXT,
  attempts INTEGER NOT NULL,
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  email_target TEXT,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast activity feed & leaderboard queries
CREATE INDEX IF NOT EXISTS idx_logs_created_at ON public.logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_snack_id ON public.logs (snack_id);
CREATE INDEX IF NOT EXISTS idx_logs_action_created ON public.logs (action_type, created_at DESC);

-- 3. Auto-update updated_at trigger on snacks
CREATE OR REPLACE FUNCTION public.handle_snack_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_snacks_updated_at ON public.snacks;
CREATE TRIGGER trg_snacks_updated_at
  BEFORE UPDATE ON public.snacks
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_snack_updated_at();

-- 4. Atomic stock adjustment + log RPC (prevents race conditions on concurrent NFC taps)
CREATE OR REPLACE FUNCTION public.record_snack_event(
  p_snack_id TEXT,
  p_user_name TEXT,
  p_device_id TEXT,
  p_change_amount INTEGER,
  p_action_type TEXT
)
RETURNS TABLE (
  snack_id TEXT,
  new_stock_count INTEGER,
  log_id UUID,
  created_at TIMESTAMPTZ
) AS $$
DECLARE
  v_new_stock INTEGER;
  v_log_id UUID;
  v_created_at TIMESTAMPTZ;
BEGIN
  UPDATE public.snacks
  SET stock_count = GREATEST(0, stock_count + p_change_amount)
  WHERE id = p_snack_id
  RETURNING stock_count INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Snack with id % not found', p_snack_id;
  END IF;

  INSERT INTO public.logs (snack_id, user_name, device_id, change_amount, action_type)
  VALUES (p_snack_id, p_user_name, p_device_id, p_change_amount, p_action_type)
  RETURNING id, logs.created_at INTO v_log_id, v_created_at;

  RETURN QUERY SELECT p_snack_id, v_new_stock, v_log_id, v_created_at;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.snacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read snacks" ON public.snacks;
CREATE POLICY "Allow public read snacks"
  ON public.snacks FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public insert snacks" ON public.snacks;
CREATE POLICY "Allow public insert snacks"
  ON public.snacks FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update snacks" ON public.snacks;
CREATE POLICY "Allow public update snacks"
  ON public.snacks FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete snacks" ON public.snacks;
CREATE POLICY "Allow public delete snacks"
  ON public.snacks FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public read logs" ON public.logs;
CREATE POLICY "Allow public read logs"
  ON public.logs FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public insert logs" ON public.logs;
CREATE POLICY "Allow public insert logs"
  ON public.logs FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete logs" ON public.logs;
CREATE POLICY "Allow public delete logs"
  ON public.logs FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public read security_alerts" ON public.security_alerts;
CREATE POLICY "Allow public read security_alerts"
  ON public.security_alerts FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public insert security_alerts" ON public.security_alerts;
CREATE POLICY "Allow public insert security_alerts"
  ON public.security_alerts FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete security_alerts" ON public.security_alerts;
CREATE POLICY "Allow public delete security_alerts"
  ON public.security_alerts FOR DELETE
  TO anon, authenticated
  USING (true);

-- 6. Enable Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.snacks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.logs;

-- 7. Seed Data (5 sample snacks)
INSERT INTO public.snacks (
  id, name, emoji, image_url, stock_count, low_stock_threshold, high_stock_threshold,
  tags, nutrition_facts, ingredients, remarks
)
VALUES
  (
    'oreo', 'Oreo Pack', '🍪', NULL, 8, 3, 8,
    ARRAY['Sweet', 'Biscuits'],
    'Serving size: 3 cookies (34g) | Calories: 160 kcal | Sugar: 14g | Fat: 7g',
    'Unbleached enriched flour, sugar, palm and/or canola oil, cocoa, high fructose corn syrup, leavening, soy lecithin.',
    'Contains wheat and soy. Halal certified.'
  ),
  (
    'maggi-cups', 'Maggi Cups', '🍜', NULL, 6, 3, 8,
    ARRAY['Savory', 'Hot Meal'],
    'Serving size: 1 cup (59g) | Calories: 260 kcal | Protein: 5.5g | Sodium: 980mg',
    'Wheat flour, palm oil, salt, spices, dehydrated vegetables, flavor enhancers.',
    'Add boiling water to fill line and wait 3 mins. Contains gluten.'
  ),
  (
    'pocky', 'Pocky Chocolate', '🥢', NULL, 5, 2, 7,
    ARRAY['Sweet', 'Biscuits'],
    'Serving size: 1 pack (47g) | Calories: 230 kcal | Sugar: 17g | Fat: 10g',
    'Wheat flour, sugar, vegetable oil, cocoa mass, whole milk powder, shortening, soy lecithin.',
    'Contains wheat, milk, and soy.'
  ),
  (
    'milo-box', 'Milo Box', '🧃', NULL, 10, 4, 9,
    ARRAY['Beverage', 'Chocolate'],
    'Serving size: 1 pack (200ml) | Calories: 130 kcal | Protein: 4.2g | Calcium: 180mg',
    'Water, skimmed milk powder, malt extract (barley), sugar, cocoa, palm olein, vitamins and minerals.',
    'Best served chilled. Shake well before drinking.'
  ),
  (
    'lays', 'Lay''s Classic', '🥔', NULL, 2, 3, 8,
    ARRAY['Savory', 'Chips'],
    'Serving size: 1 bag (28g) | Calories: 160 kcal | Fat: 10g | Sodium: 170mg',
    'Potatoes, vegetable oil (sunflower, corn, and/or canola oil), salt.',
    'Gluten-free.'
  )
ON CONFLICT (id) DO NOTHING;
