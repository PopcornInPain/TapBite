export type ActionType = 'TAKE' | 'RESTOCK' | 'AUDIT_LOSS';

export type SortOption = 'az' | 'za' | 'stock-asc' | 'stock-desc';

export type StockLevel = 'out' | 'low' | 'enough' | 'high';

export interface Snack {
  id: string;
  name: string;
  emoji: string;
  image_url: string | null;
  stock_count: number;
  low_stock_threshold: number;
  high_stock_threshold: number;
  tags: string[];
  nutrition_facts: string | null;
  nutrition_image_url: string | null;
  ingredients: string | null;
  remarks: string | null;
  updated_at: string;
}

export interface SnackInput {
  id: string;
  name: string;
  emoji: string;
  image_url?: string | null;
  stock_count: number;
  low_stock_threshold: number;
  high_stock_threshold: number;
  tags?: string[];
  nutrition_facts?: string | null;
  nutrition_image_url?: string | null;
  ingredients?: string | null;
  remarks?: string | null;
}

export interface SnackLog {
  id: string;
  snack_id: string;
  user_name: string;
  device_id: string;
  change_amount: number;
  action_type: ActionType;
  created_at: string;
}

export interface SecurityAlert {
  id: string;
  device_id: string;
  known_user_name: string | null;
  attempts: number;
  email_sent: boolean;
  email_target: string | null;
  details: string;
  created_at: string;
}

export interface DeviceIdentity {
  userName: string;
  deviceId: string;
}

export interface LeaderboardEntry {
  userName: string;
  totalTaken: number;
  topSnackEmoji?: string;
}

export interface AuditDiscrepancy {
  snack: Snack;
  physicalCount: number;
  digitalCount: number;
  delta: number; // physical - digital (negative means missing stock)
}
