import { doc, getDoc, setDoc, addDoc, collection, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db, adminDb, isFirebaseConfigured } from './firebase';
import {
  MealTimingsConfig,
  DEFAULT_CHITKARA_TIMINGS,
  validateMealTiming,
} from '@/config/mealTimings';
import { MealOccurrence, WeekMenu } from '@/types/menu';

const STORAGE_KEY = 'messsync_meal_timings_v5';
const LEGACY_KEYS = [
  'messsync_meal_timings',
  'messsync_meal_timings_v2',
  'messsync_meal_timings_v3',
  'messsync_meal_timings_v4',
];

type TimingsListener = (timings: MealTimingsConfig) => void;
const listeners = new Set<TimingsListener>();

let cachedTimings: MealTimingsConfig = DEFAULT_CHITKARA_TIMINGS;

function isOutdatedTimingCache(parsed: Partial<MealTimingsConfig>): boolean {
  const b = parsed.breakfast;
  const l = parsed.lunch;
  const s = parsed.snacks;
  const d = parsed.dinner;
  if (!b || !l || !s || !d) return true;
  if (
    b.startTime === '07:00' ||
    b.endTime === '10:00' ||
    b.endTime === '09:30' ||
    l.startTime === '12:30' ||
    l.endTime === '15:00' ||
    s.startTime === '16:00' ||
    s.startTime === '16:30' ||
    s.endTime === '17:30' ||
    s.endTime === '18:00' ||
    d.startTime === '19:00' ||
    d.startTime === '19:45' ||
    d.endTime === '21:45' ||
    d.endTime === '22:00'
  ) {
    return true;
  }
  return false;
}

// Purge legacy local storage keys and load v4 cache if valid
try {
  if (typeof localStorage !== 'undefined') {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
    const local = localStorage.getItem(STORAGE_KEY);
    if (local) {
      const parsed = JSON.parse(local) as Partial<MealTimingsConfig>;
      if (isOutdatedTimingCache(parsed)) {
        localStorage.removeItem(STORAGE_KEY);
        cachedTimings = DEFAULT_CHITKARA_TIMINGS;
      } else {
        cachedTimings = {
          breakfast: { ...DEFAULT_CHITKARA_TIMINGS.breakfast, ...parsed.breakfast },
          lunch: { ...DEFAULT_CHITKARA_TIMINGS.lunch, ...parsed.lunch },
          snacks: { ...DEFAULT_CHITKARA_TIMINGS.snacks, ...parsed.snacks },
          dinner: { ...DEFAULT_CHITKARA_TIMINGS.dinner, ...parsed.dinner },
        };
      }
    }
  }
} catch {}

function notifyListeners(timings: MealTimingsConfig) {
  cachedTimings = {
    breakfast: { ...DEFAULT_CHITKARA_TIMINGS.breakfast, ...timings.breakfast },
    lunch: { ...DEFAULT_CHITKARA_TIMINGS.lunch, ...timings.lunch },
    snacks: { ...DEFAULT_CHITKARA_TIMINGS.snacks, ...timings.snacks },
    dinner: { ...DEFAULT_CHITKARA_TIMINGS.dinner, ...timings.dinner },
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedTimings));
    }
  } catch {}
  listeners.forEach((fn) => fn(cachedTimings));
}

/**
 * Normalizes an individual MealOccurrence so its startTime and endTime
 * strictly follow the centralized meal timings configuration.
 */
export function normalizeMealTimings(
  meal: MealOccurrence,
  timings: MealTimingsConfig = cachedTimings
): MealOccurrence {
  if (!meal) return meal;
  const slotKey = meal.slotId as keyof MealTimingsConfig;
  const slotTiming = timings[slotKey];
  if (slotTiming) {
    return {
      ...meal,
      startTime: slotTiming.startTime,
      endTime: slotTiming.endTime,
      name: slotTiming.name || meal.name,
    };
  }
  return meal;
}

/**
 * Recursively normalizes all meal occurrences in a WeekMenu against official timings.
 */
export function normalizeWeekMenuTimings(
  weekMenu: WeekMenu,
  timings: MealTimingsConfig = cachedTimings
): WeekMenu {
  if (!weekMenu || !weekMenu.days) return weekMenu;
  const normalizedDays: Record<string, MealOccurrence[]> = {};
  for (const [dateStr, meals] of Object.entries(weekMenu.days)) {
    normalizedDays[dateStr] = (meals || []).map((m) => normalizeMealTimings(m, timings));
  }
  return {
    ...weekMenu,
    days: normalizedDays,
  };
}

export const mealTimingService = {
  /**
   * Returns current active timings (synchronous from cache)
   */
  getCurrentTimings(): MealTimingsConfig {
    return {
      breakfast: { ...cachedTimings.breakfast },
      lunch: { ...cachedTimings.lunch },
      snacks: { ...cachedTimings.snacks },
      dinner: { ...cachedTimings.dinner },
    };
  },

  /**
   * Fetches latest timings from Firestore (or local cache when offline)
   */
  async getTimings(): Promise<MealTimingsConfig> {
    if (db && isFirebaseConfigured()) {
      try {
        const snap = await getDoc(doc(db, 'appConfig', 'mealTimings'));
        if (snap.exists()) {
          const remote = snap.data() as MealTimingsConfig;
          notifyListeners(remote);
          return this.getCurrentTimings();
        }
      } catch (err) {
        console.warn('[mealTimingService] Firestore timings fetch note:', err);
      }
    }

    return this.getCurrentTimings();
  },

  /**
   * Subscribes to real-time changes to official timings
   */
  subscribeToTimings(callback: TimingsListener): Unsubscribe {
    listeners.add(callback);
    callback(this.getCurrentTimings());

    let firestoreUnsub: Unsubscribe | null = null;

    if (db && isFirebaseConfigured()) {
      try {
        const configDoc = doc(db, 'appConfig', 'mealTimings');
        firestoreUnsub = onSnapshot(
          configDoc,
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as MealTimingsConfig;
              notifyListeners(data);
            }
          },
          (err) => {
            console.warn('[mealTimingService] onSnapshot listener error:', err);
          }
        );
      } catch (err) {
        console.warn('[mealTimingService] onSnapshot setup error:', err);
      }
    }

    return () => {
      listeners.delete(callback);
      if (firestoreUnsub) firestoreUnsub();
    };
  },

  /**
   * Updates official timings (Admin only).
   * Validates each timing slot, writes to Firestore, records audit log, updates local caches.
   */
  async updateTimings(
    timings: MealTimingsConfig,
    adminEmail: string
  ): Promise<{ success: boolean; error?: string }> {
    const slots: ('breakfast' | 'lunch' | 'snacks' | 'dinner')[] = [
      'breakfast',
      'lunch',
      'snacks',
      'dinner',
    ];
    for (const slot of slots) {
      const check = validateMealTiming(timings[slot]);
      if (!check.valid) {
        return { success: false, error: check.error };
      }
    }

    const nowIso = new Date().toISOString();
    const payload = {
      breakfast: timings.breakfast,
      lunch: timings.lunch,
      snacks: timings.snacks,
      dinner: timings.dinner,
      timezone: 'Asia/Kolkata',
      updatedAt: nowIso,
      updatedBy: adminEmail,
    };

    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      try {
        await setDoc(doc(privilegedDb, 'appConfig', 'mealTimings'), payload);
        await addDoc(collection(privilegedDb, 'auditLogs'), {
          action: 'update_timings',
          performedBy: adminEmail,
          timestamp: nowIso,
          details: `Updated meal timings (Breakfast ${timings.breakfast.startTime}-${timings.breakfast.endTime}, Lunch ${timings.lunch.startTime}-${timings.lunch.endTime}, Snacks ${timings.snacks.startTime}-${timings.snacks.endTime}, Dinner ${timings.dinner.startTime}-${timings.dinner.endTime})`,
          targetId: 'appConfig/mealTimings',
        });
      } catch (err: any) {
        console.warn('[mealTimingService] Failed to save timings to Firestore:', err);
        return {
          success: false,
          error: err.message || 'Failed to persist timings to Firestore. Check admin privileges.',
        };
      }
    }

    notifyListeners(timings);
    return { success: true };
  },

  /**
   * Resets timings back to the official Chitkara defaults
   */
  async resetToDefaults(adminEmail: string): Promise<{ success: boolean; error?: string }> {
    return this.updateTimings(DEFAULT_CHITKARA_TIMINGS, adminEmail);
  },
};
