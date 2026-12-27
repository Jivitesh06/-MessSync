export type MealSlotKey = 'breakfast' | 'lunch' | 'snacks' | 'dinner';

export interface MealSlotTiming {
  slotId: MealSlotKey;
  name: string;
  startTime: string; // 24-hour "HH:MM"
  endTime: string;   // 24-hour "HH:MM"
  isConfigurablePlaceholder?: boolean;
  note?: string;
}

export type MealTimingsConfig = Record<MealSlotKey, MealSlotTiming>;

export interface TimeWindow {
  start: string; // 24-hour "HH:MM"
  end: string;   // 24-hour "HH:MM"
}

export type DayTimingProfile = Record<MealSlotKey, TimeWindow>;

export type ScheduleProfileType = 'weekday' | 'weekend' | 'holiday' | 'override';

export interface DateTimingOverride {
  label?: string;
  breakfast?: TimeWindow;
  lunch?: TimeWindow;
  snacks?: TimeWindow;
  dinner?: TimeWindow;
}

/**
 * Centralized dynamic date-aware meal scheduling configuration (Asia/Kolkata).
 * Stored at Firestore `appConfig/mealTimings`.
 */
export interface DynamicMealScheduleConfig {
  timezone: 'Asia/Kolkata';
  weekday: DayTimingProfile;
  weekendAndHoliday: DayTimingProfile;
  holidays: string[]; // Sorted university-declared dates in YYYY-MM-DD
  dateOverrides: Record<string, DateTimingOverride>; // YYYY-MM-DD -> slot window overrides
  updatedAt?: string;
  updatedBy?: string;
}

export interface ResolvedDateSchedule {
  date: string;
  profileType: ScheduleProfileType;
  scheduleLabel: 'Weekday Schedule' | 'Weekend Schedule' | 'Holiday Schedule' | 'Custom Schedule';
  timings: MealTimingsConfig;
  overrideLabel?: string;
}

export const MEAL_SLOT_ORDER: readonly MealSlotKey[] = [
  'breakfast',
  'lunch',
  'snacks',
  'dinner',
] as const;

export const MEAL_SLOT_NAMES: Record<MealSlotKey, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Evening Tea & Snacks',
  dinner: 'Dinner',
};

/**
 * Official Chitkara University Dynamic Meal Schedule (Asia/Kolkata).
 *
 * Regular Weekday Schedule (Mon–Fri, excluding university holidays):
 * - Breakfast: 07:30 – 08:50
 * - Lunch: 12:00 – 14:30
 * - Evening Tea & Snacks: 16:15 – 17:00
 * - Dinner: 19:30 – 20:50
 *
 * Weekend & Holiday Schedule (Sat, Sun, and university-declared holidays):
 * - Breakfast: 08:00 – 09:30
 * - Lunch: 12:00 – 14:00
 * - Evening Tea & Snacks: 16:15 – 17:00
 * - Dinner: 19:30 – 20:50
 */
export const DEFAULT_SCHEDULE_CONFIG: DynamicMealScheduleConfig = {
  timezone: 'Asia/Kolkata',
  weekday: {
    breakfast: { start: '07:30', end: '08:50' },
    lunch: { start: '12:00', end: '14:30' },
    snacks: { start: '16:15', end: '17:00' },
    dinner: { start: '19:30', end: '20:50' },
  },
  weekendAndHoliday: {
    breakfast: { start: '08:00', end: '09:30' },
    lunch: { start: '12:00', end: '14:00' },
    snacks: { start: '16:15', end: '17:00' },
    dinner: { start: '19:30', end: '20:50' },
  },
  holidays: [],
  dateOverrides: {},
};

function profileToMealTimingsConfig(profile: DayTimingProfile): MealTimingsConfig {
  return {
    breakfast: {
      slotId: 'breakfast',
      name: MEAL_SLOT_NAMES.breakfast,
      startTime: profile.breakfast.start,
      endTime: profile.breakfast.end,
    },
    lunch: {
      slotId: 'lunch',
      name: MEAL_SLOT_NAMES.lunch,
      startTime: profile.lunch.start,
      endTime: profile.lunch.end,
    },
    snacks: {
      slotId: 'snacks',
      name: MEAL_SLOT_NAMES.snacks,
      startTime: profile.snacks.start,
      endTime: profile.snacks.end,
    },
    dinner: {
      slotId: 'dinner',
      name: MEAL_SLOT_NAMES.dinner,
      startTime: profile.dinner.start,
      endTime: profile.dinner.end,
    },
  };
}

/**
 * Regular weekday default MealTimingsConfig (preserved for backward compatibility).
 */
export const DEFAULT_CHITKARA_TIMINGS: MealTimingsConfig = profileToMealTimingsConfig(
  DEFAULT_SCHEDULE_CONFIG.weekday
);

/**
 * Weekend & holiday default MealTimingsConfig.
 */
export const DEFAULT_WEEKEND_TIMINGS: MealTimingsConfig = profileToMealTimingsConfig(
  DEFAULT_SCHEDULE_CONFIG.weekendAndHoliday
);

export function isValidISODate(dateStr: string): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return false;
  const d = new Date(dateStr.trim() + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().split('T')[0] === dateStr.trim();
}

/**
 * Validates a 24-hour time string in HH:MM format.
 */
export function isValidTimeString(timeStr: string): boolean {
  if (!timeStr || typeof timeStr !== 'string') return false;
  const match = timeStr.trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return Boolean(match);
}

/**
 * Validates that a meal timing has valid format and start < end.
 */
export function validateMealTiming(timing: MealSlotTiming): { valid: boolean; error?: string } {
  return validateTimeWindow(timing.name, { start: timing.startTime, end: timing.endTime });
}

export function validateTimeWindow(
  label: string,
  window: TimeWindow
): { valid: boolean; error?: string } {
  if (!isValidTimeString(window.start)) {
    return { valid: false, error: `${label} start time must be in HH:MM format (00:00-23:59).` };
  }
  if (!isValidTimeString(window.end)) {
    return { valid: false, error: `${label} end time must be in HH:MM format (00:00-23:59).` };
  }

  const [sh, sm] = window.start.split(':').map(Number);
  const [eh, em] = window.end.split(':').map(Number);
  if (sh * 60 + sm >= eh * 60 + em) {
    return {
      valid: false,
      error: `${label} start time (${window.start}) must be strictly before end time (${window.end}).`,
    };
  }

  return { valid: true };
}

export function validateScheduleConfig(
  config: DynamicMealScheduleConfig
): { valid: boolean; error?: string } {
  for (const slot of MEAL_SLOT_ORDER) {
    const wCheck = validateTimeWindow(`Weekday ${MEAL_SLOT_NAMES[slot]}`, config.weekday[slot]);
    if (!wCheck.valid) return wCheck;
    const weCheck = validateTimeWindow(
      `Weekend & Holiday ${MEAL_SLOT_NAMES[slot]}`,
      config.weekendAndHoliday[slot]
    );
    if (!weCheck.valid) return weCheck;
  }

  for (const dateStr of config.holidays || []) {
    if (!isValidISODate(dateStr)) {
      return { valid: false, error: `Invalid holiday date "${dateStr}". Use YYYY-MM-DD.` };
    }
  }

  for (const [dateStr, override] of Object.entries(config.dateOverrides || {})) {
    if (!isValidISODate(dateStr)) {
      return { valid: false, error: `Invalid override date "${dateStr}". Use YYYY-MM-DD.` };
    }
    for (const slot of MEAL_SLOT_ORDER) {
      const win = override[slot];
      if (win) {
        const oCheck = validateTimeWindow(
          `Override ${dateStr} ${MEAL_SLOT_NAMES[slot]}`,
          win
        );
        if (!oCheck.valid) return oCheck;
      }
    }
  }

  return { valid: true };
}

/**
 * Returns true if the given ISO date (YYYY-MM-DD) falls on Saturday or Sunday.
 * Uses UTC noon so device local timezone can never shift the calendar day.
 */
export function isWeekendDate(dateStr: string): boolean {
  if (!isValidISODate(dateStr)) return false;
  const day = new Date(dateStr + 'T12:00:00Z').getUTCDay(); // 0 = Sun, 6 = Sat
  return day === 0 || day === 6;
}

/**
 * Returns a deep-cloned DynamicMealScheduleConfig safely normalized from either
 * the new dynamic Firestore schema or a legacy flat MealTimingsConfig object.
 */
export function normalizeScheduleConfig(raw: any): DynamicMealScheduleConfig {
  const safeWindow = (candidate: any, fallback: TimeWindow): TimeWindow => {
    const start = candidate?.start ?? candidate?.startTime;
    const end = candidate?.end ?? candidate?.endTime;
    if (isValidTimeString(start) && isValidTimeString(end)) {
      const check = validateTimeWindow('Slot', { start, end });
      if (check.valid) return { start, end };
    }
    return { ...fallback };
  };

  if (!raw || typeof raw !== 'object') {
    return cloneScheduleConfig(DEFAULT_SCHEDULE_CONFIG);
  }

  // Prefer explicit weekday/weekendAndHoliday profiles; fall back to legacy flat keys for weekday
  const weekdaySource = raw.weekday || raw;
  const weekendSource = raw.weekendAndHoliday || {};

  const weekday: DayTimingProfile = {
    breakfast: safeWindow(weekdaySource.breakfast, DEFAULT_SCHEDULE_CONFIG.weekday.breakfast),
    lunch: safeWindow(weekdaySource.lunch, DEFAULT_SCHEDULE_CONFIG.weekday.lunch),
    snacks: safeWindow(weekdaySource.snacks, DEFAULT_SCHEDULE_CONFIG.weekday.snacks),
    dinner: safeWindow(weekdaySource.dinner, DEFAULT_SCHEDULE_CONFIG.weekday.dinner),
  };

  const weekendAndHoliday: DayTimingProfile = {
    breakfast: safeWindow(
      weekendSource.breakfast,
      DEFAULT_SCHEDULE_CONFIG.weekendAndHoliday.breakfast
    ),
    lunch: safeWindow(weekendSource.lunch, DEFAULT_SCHEDULE_CONFIG.weekendAndHoliday.lunch),
    snacks: safeWindow(weekendSource.snacks, DEFAULT_SCHEDULE_CONFIG.weekendAndHoliday.snacks),
    dinner: safeWindow(weekendSource.dinner, DEFAULT_SCHEDULE_CONFIG.weekendAndHoliday.dinner),
  };

  const holidays: string[] = Array.isArray(raw.holidays)
    ? Array.from(
        new Set<string>(
          raw.holidays.filter((d: unknown): d is string => typeof d === 'string' && isValidISODate(d))
        )
      ).sort()
    : [];

  const dateOverrides: Record<string, DateTimingOverride> = {};
  if (raw.dateOverrides && typeof raw.dateOverrides === 'object') {
    for (const [dateStr, ov] of Object.entries(raw.dateOverrides as Record<string, any>)) {
      if (!isValidISODate(dateStr) || !ov || typeof ov !== 'object') continue;
      const cleanOverride: DateTimingOverride = {};
      if (typeof ov.label === 'string' && ov.label.trim()) {
        cleanOverride.label = ov.label.trim();
      }
      for (const slot of MEAL_SLOT_ORDER) {
        if (ov[slot]) {
          const fallback = weekendAndHoliday[slot];
          const w = safeWindow(ov[slot], fallback);
          if (
            isValidTimeString(ov[slot].start ?? ov[slot].startTime) &&
            isValidTimeString(ov[slot].end ?? ov[slot].endTime)
          ) {
            cleanOverride[slot] = w;
          }
        }
      }
      if (MEAL_SLOT_ORDER.some((s) => Boolean(cleanOverride[s]))) {
        dateOverrides[dateStr] = cleanOverride;
      }
    }
  }

  return {
    timezone: 'Asia/Kolkata',
    weekday,
    weekendAndHoliday,
    holidays,
    dateOverrides,
    ...(typeof raw.updatedAt === 'string' ? { updatedAt: raw.updatedAt } : {}),
    ...(typeof raw.updatedBy === 'string' ? { updatedBy: raw.updatedBy } : {}),
  };
}

export function cloneScheduleConfig(config: DynamicMealScheduleConfig): DynamicMealScheduleConfig {
  const dateOverrides: Record<string, DateTimingOverride> = {};
  for (const [k, v] of Object.entries(config.dateOverrides || {})) {
    dateOverrides[k] = {
      ...(v.label ? { label: v.label } : {}),
      ...(v.breakfast ? { breakfast: { ...v.breakfast } } : {}),
      ...(v.lunch ? { lunch: { ...v.lunch } } : {}),
      ...(v.snacks ? { snacks: { ...v.snacks } } : {}),
      ...(v.dinner ? { dinner: { ...v.dinner } } : {}),
    };
  }
  return {
    timezone: 'Asia/Kolkata',
    weekday: {
      breakfast: { ...config.weekday.breakfast },
      lunch: { ...config.weekday.lunch },
      snacks: { ...config.weekday.snacks },
      dinner: { ...config.weekday.dinner },
    },
    weekendAndHoliday: {
      breakfast: { ...config.weekendAndHoliday.breakfast },
      lunch: { ...config.weekendAndHoliday.lunch },
      snacks: { ...config.weekendAndHoliday.snacks },
      dinner: { ...config.weekendAndHoliday.dinner },
    },
    holidays: [...(config.holidays || [])],
    dateOverrides,
    ...(config.updatedAt ? { updatedAt: config.updatedAt } : {}),
    ...(config.updatedBy ? { updatedBy: config.updatedBy } : {}),
  };
}

/**
 * Resolves the authoritative schedule profile and slot timings for a specific ISO date.
 * Priority order:
 *   1. Administrator-defined date-specific timing override
 *   2. University-declared holiday schedule
 *   3. Saturday or Sunday weekend schedule
 *   4. Regular weekday schedule
 */
export function resolveScheduleForDate(
  dateStr: string,
  config: DynamicMealScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): ResolvedDateSchedule {
  const isHoliday = Array.isArray(config.holidays) && config.holidays.includes(dateStr);
  const isWknd = isWeekendDate(dateStr);
  const baseProfile: DayTimingProfile =
    isHoliday || isWknd ? config.weekendAndHoliday : config.weekday;
  const baseType: ScheduleProfileType = isHoliday
    ? 'holiday'
    : isWknd
    ? 'weekend'
    : 'weekday';
  const baseLabel: ResolvedDateSchedule['scheduleLabel'] = isHoliday
    ? 'Holiday Schedule'
    : isWknd
    ? 'Weekend Schedule'
    : 'Weekday Schedule';

  const override = config.dateOverrides?.[dateStr];
  const hasSlotOverride = Boolean(
    override && MEAL_SLOT_ORDER.some((slot) => Boolean(override[slot]))
  );

  const effectiveProfile: DayTimingProfile = {
    breakfast: override?.breakfast ? { ...override.breakfast } : { ...baseProfile.breakfast },
    lunch: override?.lunch ? { ...override.lunch } : { ...baseProfile.lunch },
    snacks: override?.snacks ? { ...override.snacks } : { ...baseProfile.snacks },
    dinner: override?.dinner ? { ...override.dinner } : { ...baseProfile.dinner },
  };

  return {
    date: dateStr,
    profileType: hasSlotOverride ? 'override' : baseType,
    scheduleLabel: hasSlotOverride ? 'Custom Schedule' : baseLabel,
    timings: profileToMealTimingsConfig(effectiveProfile),
    ...(override?.label ? { overrideLabel: override.label } : {}),
  };
}

/**
 * Centralized timing resolver for any calendar date (YYYY-MM-DD).
 * Never uses the current device date when resolving timings for another date.
 */
export function getMealTimingsForDate(
  dateStr: string,
  config: DynamicMealScheduleConfig = DEFAULT_SCHEDULE_CONFIG
): MealTimingsConfig {
  return resolveScheduleForDate(dateStr, config).timings;
}

/**
 * Helper to determine if an argument is a DynamicMealScheduleConfig vs legacy flat MealTimingsConfig.
 */
export function isDynamicScheduleConfig(
  input: DynamicMealScheduleConfig | MealTimingsConfig | undefined
): input is DynamicMealScheduleConfig {
  return Boolean(input && 'weekday' in input && 'weekendAndHoliday' in input);
}
