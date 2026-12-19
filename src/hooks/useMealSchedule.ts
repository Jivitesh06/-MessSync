import { useState, useEffect, useMemo } from 'react';
import { MealOccurrence, WeekMenu } from '@/types/menu';
import {
  formatISODate,
  getNowInIST,
  getSmartCurrentMeal,
  timeToMinutes,
} from '@/utils/dateUtils';

export interface MealScheduleResult {
  now: Date;
  todayStr: string;
  primaryMeal: MealOccurrence | null;
  isTomorrow: boolean;
  upcomingMeals: MealOccurrence[];
}

/**
 * Pure selector computing the primary meal and chronological remaining upcoming meals.
 * Never returns already completed meals for the Today view.
 *
 * Examples:
 * - During Breakfast -> primary: Breakfast; upcoming: [Lunch, Evening Snacks, Dinner]
 * - During Lunch     -> primary: Lunch;     upcoming: [Evening Snacks, Dinner]
 * - During Dinner    -> primary: Dinner;    upcoming: [Tomorrow's Breakfast]
 * - After Dinner     -> primary: Tomorrow's Breakfast (isTomorrow: true); upcoming: []
 */
export function selectMealSchedule(
  todayMeals: MealOccurrence[],
  tomorrowMeals: MealOccurrence[] | undefined,
  now: Date
): Omit<MealScheduleResult, 'now' | 'todayStr'> {
  if (!todayMeals || todayMeals.length === 0) {
    return { primaryMeal: null, isTomorrow: false, upcomingMeals: [] };
  }

  const sortedToday = [...todayMeals].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  );
  const { meal: primaryMeal, isTomorrow } = getSmartCurrentMeal(
    sortedToday,
    tomorrowMeals,
    now
  );

  if (!primaryMeal) {
    return { primaryMeal: null, isTomorrow: false, upcomingMeals: [] };
  }

  if (isTomorrow) {
    return { primaryMeal, isTomorrow: true, upcomingMeals: [] };
  }

  const primaryIdx = sortedToday.findIndex((m) => m.slotId === primaryMeal.slotId);
  const remainingToday =
    primaryIdx !== -1 ? sortedToday.slice(primaryIdx + 1) : [];

  if (remainingToday.length > 0) {
    return {
      primaryMeal,
      isTomorrow: false,
      upcomingMeals: remainingToday,
    };
  }

  // If primary meal is the final meal of today (Dinner), surface Tomorrow's Breakfast next
  if (tomorrowMeals && tomorrowMeals.length > 0) {
    const tomorrowBreakfast =
      tomorrowMeals.find((m) => m.slotId === 'breakfast') || tomorrowMeals[0];
    return {
      primaryMeal,
      isTomorrow: false,
      upcomingMeals: tomorrowBreakfast ? [tomorrowBreakfast] : [],
    };
  }

  // Safe fallback if tomorrow's menu isn't loaded yet
  return {
    primaryMeal,
    isTomorrow: false,
    upcomingMeals: [],
  };
}

/**
 * Live IST clock hook returning current meal, tomorrow status, and upcoming meals.
 * Updates automatically every 15 seconds without requiring page reloads.
 */
export function useMealSchedule(
  weekMenu: WeekMenu | null,
  tomorrowMealsOverride?: MealOccurrence[]
): MealScheduleResult {
  const [now, setNow] = useState<Date>(() => getNowInIST());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(getNowInIST());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const todayStr = formatISODate(now);

  return useMemo(() => {
    if (!weekMenu) {
      return { now, todayStr, primaryMeal: null, isTomorrow: false, upcomingMeals: [] };
    }

    const allDates = Object.keys(weekMenu.days).sort();
    const todayMeals = weekMenu.days[todayStr] || [];
    const todayIdx = allDates.indexOf(todayStr);
    const tomorrowStr =
      todayIdx !== -1 && todayIdx + 1 < allDates.length
        ? allDates[todayIdx + 1]
        : undefined;
    const tomorrowMeals = tomorrowStr
      ? weekMenu.days[tomorrowStr]
      : tomorrowMealsOverride;

    // If viewing a week that doesn't contain todayStr (e.g. edge midnight transition), fall back gracefully
    const pool = todayMeals.length > 0 ? todayMeals : Object.values(weekMenu.days)[0] || [];
    const schedule = selectMealSchedule(pool, tomorrowMeals, now);

    return {
      now,
      todayStr,
      ...schedule,
    };
  }, [weekMenu, tomorrowMealsOverride, now, todayStr]);
}
