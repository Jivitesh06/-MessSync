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
 * Live IST clock hook that recalculates every 30 seconds AND immediately
 * whenever the tab becomes visible, regains focus, or restores from bfcache.
 */
export function useISTClock(): Date {
  const [now, setNow] = useState<Date>(() => getNowInIST());

  useEffect(() => {
    const syncNow = () => setNow(getNowInIST());
    // Sync immediately on mount so tab switches never show stale meal state
    syncNow();

    const timer = setInterval(syncNow, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow();
    };

    window.addEventListener('focus', syncNow);
    window.addEventListener('pageshow', syncNow);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', syncNow);
      window.removeEventListener('pageshow', syncNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return now;
}

/**
 * Pure selector computing the primary meal and chronological remaining upcoming meals.
 * Never returns already completed meals for the Today view.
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

  if (tomorrowMeals && tomorrowMeals.length > 0) {
    const tomorrowBreakfast =
      tomorrowMeals.find((m) => m.slotId === 'breakfast') || tomorrowMeals[0];
    return {
      primaryMeal,
      isTomorrow: false,
      upcomingMeals: tomorrowBreakfast ? [tomorrowBreakfast] : [],
    };
  }

  return {
    primaryMeal,
    isTomorrow: false,
    upcomingMeals: [],
  };
}

/**
 * Live IST meal schedule hook — always fresh on mount, tab return, focus, and every 30s.
 */
export function useMealSchedule(
  weekMenu: WeekMenu | null,
  tomorrowMealsOverride?: MealOccurrence[]
): MealScheduleResult {
  const now = useISTClock();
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

    const pool = todayMeals.length > 0 ? todayMeals : Object.values(weekMenu.days)[0] || [];
    const schedule = selectMealSchedule(pool, tomorrowMeals, now);

    return {
      now,
      todayStr,
      ...schedule,
    };
  }, [weekMenu, tomorrowMealsOverride, now, todayStr]);
}
