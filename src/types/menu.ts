export type MealCategory = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export interface Dish {
  id: string;
  name: string;
  category?: 'Main' | 'Breads' | 'Rice' | 'Dessert' | 'Beverage' | 'Sides' | 'Salad';
  isVegetarian: boolean;
  isSpecial?: boolean;
  isAlternative?: boolean; // Indicates "/" items served according to availability on alternate weeks
  servingNote?: string; // e.g. "Alternate week item; Egg Bhurji served once a month"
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
  category?: Dish['category'];
  isVegetarian: boolean;
  isSpecial?: boolean;
  isAlternative?: boolean;
  servingNote?: string;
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
