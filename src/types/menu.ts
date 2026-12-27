export type MealCategory = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type MenuItemType = 'regular' | 'alternative' | 'special_frequency';

export interface DishAlternativeOption {
  id: string;
  name: string;
  isVegetarian: boolean;
  servingCondition?: string; // e.g. "Once a month"
}

export interface Dish {
  id: string;
  name: string; // Full readable label (kept for backward compatibility, search, diffs)
  itemType?: MenuItemType; // 'regular' | 'alternative' | 'special_frequency'
  alternativeGroup?: string; // Unique group identifier inside the meal (e.g. "thu-dinner-alt-1")
  options?: DishAlternativeOption[]; // Structured choices when itemType === 'alternative'
  confirmedOptionId?: string; // Date-specific admin confirmation (never persisted in recurring template)
  confirmedDishName?: string; // Denormalized name of confirmed alternative for a specific date
  servingCondition?: string; // e.g. "Subject to availability", "Once a month"
  category?: 'Main' | 'Breads' | 'Rice' | 'Dessert' | 'Beverage' | 'Sides' | 'Salad';
  isVegetarian: boolean;
  isSpecial?: boolean;
  isAlternative?: boolean; // Backward-compat alias for itemType === 'alternative'
  servingNote?: string; // Backward-compat note
  needsReview?: boolean; // Flagged when OCR text has low confidence or glare
  reviewNote?: string;
}

export interface MealOccurrence {
  id: string; // Deterministic: e.g. "2026-12-19-lunch"
  date: string; // "YYYY-MM-DD"
  dayOfWeek: DayOfWeek;
  slotId: MealCategory | string;
  name: string; // "Breakfast", "Lunch", "Evening Tea & Snacks", "Dinner"
  startTime: string; // e.g. "07:30" (24h)
  endTime: string; // e.g. "08:50" (24h)
  dishes: Dish[];
  ratingSummary?: {
    average: number;
    count: number;
    distribution?: Record<number, number>;
  };
  notes?: string;
  publishedVersion?: number;
  updatedAt: string;
}

export interface WeekMenu {
  id: string; // "week-2026-12-14"
  startDate: string; // "2026-12-14" (Monday)
  endDate: string; // "2026-12-20" (Sunday)
  label: string;
  isPublished: boolean;
  isRecurringTemplate?: boolean; // True when materialized from appConfig/recurringMenu
  source?: string; // e.g. "Chitkara University mess menu board"
  publishedAt?: string;
  publishedBy?: string;
  version: number;
  days: Record<string, MealOccurrence[]>; // date "YYYY-MM-DD" -> array of 4 meals
  guidelines?: string[];
  sourcePhotoUrl?: string;
}

export interface RecurringMenuDish {
  name: string;
  itemType?: MenuItemType;
  alternativeGroup?: string;
  options?: DishAlternativeOption[];
  servingCondition?: string;
  category?: Dish['category'];
  isVegetarian: boolean;
  isSpecial?: boolean;
  isAlternative?: boolean;
  servingNote?: string;
  needsReview?: boolean;
  reviewNote?: string;
}

export interface RecurringMenuMeal {
  slotId: MealCategory;
  name: string;
  dishes: RecurringMenuDish[];
}

export interface RecurringMenuTemplate {
  id: string; // "recurringMenu"
  version: number;
  isPublished: boolean;
  source: string;
  effectiveFrom?: string; // Actual activation date (YYYY-MM-DD, IST)
  publishedAt: string;
  publishedBy: string;
  guidelines: string[];
  days: Record<DayOfWeek, RecurringMenuMeal[]>;
}

export interface MenuDraft {
  id: string;
  weekId: string;
  startDate: string;
  endDate: string;
  label: string;
  days: Record<string, MealOccurrence[]>;
  sourcePhotoUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  hasUncertainDishes: boolean;
}

export interface MenuVersion {
  id: string;
  weekId: string;
  version: number;
  publishedAt: string;
  publishedBy: string;
  data: WeekMenu;
  changeSummary: string;
}

export interface MealTimingConfig {
  slotId: string;
  name: string;
  startTime: string;
  endTime: string;
  enabled: boolean;
}
