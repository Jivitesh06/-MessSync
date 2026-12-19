export type PositiveFeedbackTag =
  | 'taste'
  | 'freshness'
  | 'variety'
  | 'quantity'
  | 'temperature';

export type NegativeFeedbackTag =
  | 'poor_taste'
  | 'too_oily'
  | 'served_cold'
  | 'less_quantity'
  | 'poor_quality'
  | 'not_fresh';

export type FeedbackTag = PositiveFeedbackTag | NegativeFeedbackTag;

export interface FeedbackTagOption {
  id: FeedbackTag;
  label: string;
  sentiment: 'positive' | 'negative';
}

export const POSITIVE_FEEDBACK_TAGS: FeedbackTagOption[] = [
  { id: 'taste', label: 'Great Taste', sentiment: 'positive' },
  { id: 'freshness', label: 'Fresh & Crisp', sentiment: 'positive' },
  { id: 'variety', label: 'Good Variety', sentiment: 'positive' },
  { id: 'quantity', label: 'Generous Quantity', sentiment: 'positive' },
  { id: 'temperature', label: 'Served Hot', sentiment: 'positive' },
];

export const NEGATIVE_FEEDBACK_TAGS: FeedbackTagOption[] = [
  { id: 'poor_taste', label: 'Poor Taste', sentiment: 'negative' },
  { id: 'too_oily', label: 'Too Oily', sentiment: 'negative' },
  { id: 'served_cold', label: 'Served Cold', sentiment: 'negative' },
  { id: 'less_quantity', label: 'Less Quantity', sentiment: 'negative' },
  { id: 'poor_quality', label: 'Poor Quality', sentiment: 'negative' },
  { id: 'not_fresh', label: 'Not Fresh', sentiment: 'negative' },
];

export const AVAILABLE_FEEDBACK_TAGS: FeedbackTagOption[] = [
  ...POSITIVE_FEEDBACK_TAGS,
  ...NEGATIVE_FEEDBACK_TAGS,
];

export const FEEDBACK_TAG_LABELS: Record<string, string> = Object.fromEntries(
  AVAILABLE_FEEDBACK_TAGS.map((t) => [t.id, t.label])
);

export interface RatingRecord {
  id: string; // Deterministic: "${date}-${slotId}_${uid}" (=== "${mealId}_${uid}")
  mealId: string; // e.g. "2026-12-19-dinner"
  date: string; // "YYYY-MM-DD" in Asia/Kolkata
  slotId: string; // "breakfast" | "lunch" | "snacks" | "dinner"
  rating: number; // Integer 1 to 5
  tags: FeedbackTag[];
  comment?: string;
  deviceId: string; // Authenticated Firebase UID (kept as deviceId for schema compatibility)
  userId?: string; // Mirror of authenticated Firebase UID
  createdAt: any; // ISO string or Firestore Timestamp
  updatedAt: any; // ISO string or Firestore Timestamp
  isModerated?: boolean;
  status: 'published' | 'pending' | 'flagged' | 'hidden';
}

export interface RatingAggregate {
  mealId: string;
  date: string;
  slotId: string;
  mealName: string;
  average: number; // 0.0 - 5.0
  count: number;
  distribution: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
  tagCounts: Record<string, number>;
  lastUpdated: string;
}

export interface HistoricalMealStats {
  slotId: 'breakfast' | 'lunch' | 'snacks' | 'dinner';
  label: string;
  average: number; // Weighted average across all genuine individual ratings
  count: number;
  sum: number;
}

export interface PendingRatingQueueItem {
  id: string;
  mealId: string;
  date?: string;
  slotId?: string;
  rating: number;
  tags: FeedbackTag[];
  comment?: string;
  deviceId: string;
  timestamp: string;
  synced: boolean;
  retryCount: number;
}
