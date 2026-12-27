import { doc, getDoc, setDoc, addDoc, collection, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db, adminDb, isFirebaseConfigured } from './firebase';
import { idbStorage } from './idbStorage';
import {
  DynamicMealScheduleConfig,
  MealTimingsConfig,
  DEFAULT_SCHEDULE_CONFIG,
  ResolvedDateSchedule,
  cloneScheduleConfig,
  getMealTimingsForDate,
  isDynamicScheduleConfig,
  normalizeScheduleConfig,
  resolveScheduleForDate,
  validateScheduleConfig,
} from '@/config/mealTimings';
import { MealOccurrence, WeekMenu } from '@/types/menu';
import { getTodayIST } from '@/utils/dateUtils';

const STORAGE_KEY = 'messsync_meal_timings_v6';
const LEGACY_KEYS = [
  'messsync_meal_timings',
  'messsync_meal_timings_v2',
  'messsync_meal_timings_v3',
  'messsync_meal_timings_v4',
  'messsync_meal_timings_v5',
];

type ScheduleListener = (schedule: DynamicMealScheduleConfig) => void;
type TimingsListener = (timings: MealTimingsConfig) => void;

const scheduleListeners = new Set<ScheduleListener>();
const legacyTimingsListeners = new Set<TimingsListener>();

let cachedSchedule: DynamicMealScheduleConfig = cloneScheduleConfig(DEFAULT_SCHEDULE_CONFIG);

// Purge stale localStorage caches and load v6 dynamic schedule if valid
try {
  if (typeof localStorage !== 'undefined') {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
    const local = localStorage.getItem(STORAGE_KEY);
    if (local) {
      const parsed = JSON.parse(local);
      if (parsed && parsed.weekday && parsed.weekendAndHoliday) {
        cachedSchedule = normalizeScheduleConfig(parsed);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }
} catch {}

// Warm up from IndexedDB asynchronously (without overwriting fresher in-memory remote state)
let hasRemoteSchedule = false;
idbStorage
  .getScheduleConfig()
  .then((cfg) => {
    if (!hasRemoteSchedule && cfg && cfg.weekday && cfg.weekendAndHoliday) {
      notifyScheduleListeners(cfg, false);
    }
  })
  .catch(() => {});

function notifyScheduleListeners(
  next: DynamicMealScheduleConfig,
  persistIdb: boolean = true
) {
  cachedSchedule = normalizeScheduleConfig(next);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedSchedule));
    }
  } catch {}
  if (persistIdb) {
    idbStorage.saveScheduleConfig(cachedSchedule).catch(() => {});
  }
  const snapshot = cloneScheduleConfig(cachedSchedule);
  scheduleListeners.forEach((fn) => fn(snapshot));
  const todayTimings = getMealTimingsForDate(getTodayIST(), cachedSchedule);
  legacyTimingsListeners.forEach((fn) => fn(todayTimings));
}

/**
 * Normalizes an individual MealOccurrence so its startTime and endTime
 * strictly follow the centralized date-specific schedule configuration.
 */
export function normalizeMealTimings(
  meal: MealOccurrence,
  configOrTimings?: DynamicMealScheduleConfig | MealTimingsConfig
): MealOccurrence {
  if (!meal) return meal;
  const resolvedTimings: MealTimingsConfig = isDynamicScheduleConfig(configOrTimings)
    ? getMealTimingsForDate(meal.date, configOrTimings)
    : configOrTimings
    ? configOrTimings
    : getMealTimingsForDate(meal.date, cachedSchedule);

  const slotKey = meal.slotId as keyof MealTimingsConfig;
  const slotTiming = resolvedTimings[slotKey];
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
 * Recursively normalizes all meal occurrences in a WeekMenu using each occurrence's exact calendar date.
 * E.g. Saturday's meals receive weekend timings even when viewed on a Wednesday.
 */
export function normalizeWeekMenuTimings(
  weekMenu: WeekMenu,
  configOrTimings?: DynamicMealScheduleConfig | MealTimingsConfig
): WeekMenu {
  if (!weekMenu || !weekMenu.days) return weekMenu;
  const normalizedDays: Record<string, MealOccurrence[]> = {};
  for (const [dateStr, meals] of Object.entries(weekMenu.days)) {
    const dayTimings: MealTimingsConfig = isDynamicScheduleConfig(configOrTimings)
      ? getMealTimingsForDate(dateStr, configOrTimings)
      : configOrTimings
      ? configOrTimings
      : getMealTimingsForDate(dateStr, cachedSchedule);
    normalizedDays[dateStr] = (meals || []).map((m) => normalizeMealTimings(m, dayTimings));
  }
  return {
    ...weekMenu,
    days: normalizedDays,
  };
}

/**
 * Helper to serialize DynamicMealScheduleConfig into the Firestore `appConfig/mealTimings` payload,
 * including mirrored legacy flat keys (`breakfast`, `lunch`, `snacks`, `dinner` from `weekday`)
 * for safe backward compatibility with already-open older clients.
 */
export function buildFirestoreSchedulePayload(
  schedule: DynamicMealScheduleConfig,
  updatedBy: string,
  updatedAt: string = new Date().toISOString()
) {
  const weekdayTimings = getMealTimingsForDate('2026-12-28', schedule); // Monday helper only for flat fallback
  const clean = normalizeScheduleConfig(schedule);
  return {
    timezone: 'Asia/Kolkata' as const,
    weekday: clean.weekday,
    weekendAndHoliday: clean.weekendAndHoliday,
    holidays: clean.holidays,
    dateOverrides: clean.dateOverrides,
    // Backward-compat flat keys mirrored from weekday (used by older cached clients only)
    breakfast: weekdayTimings.breakfast,
    lunch: weekdayTimings.lunch,
    snacks: weekdayTimings.snacks,
    dinner: weekdayTimings.dinner,
    updatedAt,
    updatedBy,
  };
}

export const mealTimingService = {
  /**
   * Returns current dynamic schedule config (synchronous from cache).
   */
  getCurrentSchedule(): DynamicMealScheduleConfig {
    return cloneScheduleConfig(cachedSchedule);
  },

  /**
   * Resolves the full schedule profile & timings for any ISO date (YYYY-MM-DD).
   */
  resolveForDate(dateStr: string): ResolvedDateSchedule {
    return resolveScheduleForDate(dateStr, cachedSchedule);
  },

  /**
   * Returns current active timings for a specific date (defaults to today IST).
   */
  getTimingsForDate(dateStr: string = getTodayIST()): MealTimingsConfig {
    return getMealTimingsForDate(dateStr, cachedSchedule);
  },

  /**
   * Backward-compatible synchronous getter for today's resolved timings (IST).
   */
  getCurrentTimings(dateStr?: string): MealTimingsConfig {
    return getMealTimingsForDate(dateStr || getTodayIST(), cachedSchedule);
  },

  /**
   * Fetches latest dynamic schedule config from Firestore (or local cache when offline).
   */
  async getSchedule(): Promise<DynamicMealScheduleConfig> {
    if (db && isFirebaseConfigured()) {
      try {
        const snap = await getDoc(doc(db, 'appConfig', 'mealTimings'));
        if (snap.exists()) {
          hasRemoteSchedule = true;
          const normalized = normalizeScheduleConfig(snap.data());
          notifyScheduleListeners(normalized);
          return cloneScheduleConfig(normalized);
        }
      } catch (err) {
        console.warn('[mealTimingService] Firestore schedule fetch note:', err);
      }
    }
    const idbCfg = await idbStorage.getScheduleConfig();
    if (idbCfg && !hasRemoteSchedule) {
      notifyScheduleListeners(idbCfg, false);
    }
    return cloneScheduleConfig(cachedSchedule);
  },

  async getTimings(dateStr?: string): Promise<MealTimingsConfig> {
    const sched = await this.getSchedule();
    return getMealTimingsForDate(dateStr || getTodayIST(), sched);
  },

  /**
   * Subscribes to real-time changes to the dynamic day-based schedule config.
   */
  subscribeToSchedule(callback: ScheduleListener): Unsubscribe {
    scheduleListeners.add(callback);
    callback(this.getCurrentSchedule());

    let firestoreUnsub: Unsubscribe | null = null;
    if (db && isFirebaseConfigured()) {
      try {
        firestoreUnsub = onSnapshot(
          doc(db, 'appConfig', 'mealTimings'),
          (snap) => {
            if (snap.exists()) {
              hasRemoteSchedule = true;
              notifyScheduleListeners(normalizeScheduleConfig(snap.data()));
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
      scheduleListeners.delete(callback);
      if (firestoreUnsub) firestoreUnsub();
    };
  },

  /**
   * Backward-compatible subscriber emitting today's resolved MealTimingsConfig.
   */
  subscribeToTimings(callback: TimingsListener): Unsubscribe {
    legacyTimingsListeners.add(callback);
    callback(this.getCurrentTimings());

    let firestoreUnsub: Unsubscribe | null = null;
    if (db && isFirebaseConfigured()) {
      try {
        firestoreUnsub = onSnapshot(
          doc(db, 'appConfig', 'mealTimings'),
          (snap) => {
            if (snap.exists()) {
              hasRemoteSchedule = true;
              notifyScheduleListeners(normalizeScheduleConfig(snap.data()));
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
      legacyTimingsListeners.delete(callback);
      if (firestoreUnsub) firestoreUnsub();
    };
  },

  /**
   * Updates the full dynamic schedule config (Admin only).
   * Validates weekday timings, weekend/holiday timings, holiday dates, and date overrides.
   */
  async updateSchedule(
    schedule: DynamicMealScheduleConfig,
    adminEmail: string
  ): Promise<{ success: boolean; error?: string }> {
    const clean = normalizeScheduleConfig(schedule);
    const check = validateScheduleConfig(clean);
    if (!check.valid) {
      return { success: false, error: check.error };
    }

    const nowIso = new Date().toISOString();
    const payload = buildFirestoreSchedulePayload(clean, adminEmail, nowIso);

    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      try {
        await setDoc(doc(privilegedDb, 'appConfig', 'mealTimings'), payload);
        await addDoc(collection(privilegedDb, 'auditLogs'), {
          action: 'update_timings',
          performedBy: adminEmail,
          timestamp: nowIso,
          details: `Updated dynamic meal schedule (Weekday B ${clean.weekday.breakfast.start}-${clean.weekday.breakfast.end}, L ${clean.weekday.lunch.start}-${clean.weekday.lunch.end}; Weekend/Holiday B ${clean.weekendAndHoliday.breakfast.start}-${clean.weekendAndHoliday.breakfast.end}, L ${clean.weekendAndHoliday.lunch.start}-${clean.weekendAndHoliday.lunch.end}; Holidays: ${clean.holidays.length}; Date overrides: ${Object.keys(clean.dateOverrides).length})`,
          targetId: 'appConfig/mealTimings',
        });
      } catch (err: any) {
        console.warn('[mealTimingService] Failed to save schedule to Firestore:', err);
        return {
          success: false,
          error: err.message || 'Failed to persist schedule to Firestore. Check admin privileges.',
        };
      }
    }

    hasRemoteSchedule = true;
    notifyScheduleListeners({ ...clean, updatedAt: nowIso, updatedBy: adminEmail });
    return { success: true };
  },

  /**
   * Backward-compatible weekday timing updater.
   */
  async updateTimings(
    timings: MealTimingsConfig,
    adminEmail: string
  ): Promise<{ success: boolean; error?: string }> {
    const next = this.getCurrentSchedule();
    next.weekday = {
      breakfast: { start: timings.breakfast.startTime, end: timings.breakfast.endTime },
      lunch: { start: timings.lunch.startTime, end: timings.lunch.endTime },
      snacks: { start: timings.snacks.startTime, end: timings.snacks.endTime },
      dinner: { start: timings.dinner.startTime, end: timings.dinner.endTime },
    };
    return this.updateSchedule(next, adminEmail);
  },

  async resetToDefaults(adminEmail: string): Promise<{ success: boolean; error?: string }> {
    return this.updateSchedule(DEFAULT_SCHEDULE_CONFIG, adminEmail);
  },
};
