import { useState, useEffect, useCallback } from 'react';

export type MealReminderSlot = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type MealReminderPrefs = Record<MealReminderSlot, boolean>;

const STORAGE_KEY = 'messsync_meal_reminders';

const DEFAULT_PREFS: MealReminderPrefs = {
  breakfast: false,
  lunch: false,
  snacks: false,
  dinner: false,
};

function loadPrefs(): MealReminderPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    }
  } catch {}
  return DEFAULT_PREFS;
}

/**
 * Opt-in per-meal reminder toggles.
 * Requests browser notification permission ONLY when a user switches a toggle ON.
 */
export function useMealReminders() {
  const [prefs, setPrefs] = useState<MealReminderPrefs>(loadPrefs);
  const [permissionNote, setPermissionNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }, [prefs]);

  const toggleReminder = useCallback(async (slot: MealReminderSlot) => {
    setPermissionNote(null);
    const nextVal = !prefs[slot];

    if (nextVal) {
      if (typeof window === 'undefined' || !('Notification' in window)) {
        setPermissionNote('Notifications are not supported in this browser.');
        return;
      }
      if (Notification.permission === 'default') {
        try {
          const result = await Notification.requestPermission();
          if (result !== 'granted') {
            setPermissionNote('Enable notifications in browser settings to receive reminders.');
            return;
          }
        } catch {
          setPermissionNote('Could not request notification permission.');
          return;
        }
      } else if (Notification.permission === 'denied') {
        setPermissionNote('Notifications are blocked in your browser settings.');
        return;
      }
    }

    setPrefs((prev) => ({ ...prev, [slot]: nextVal }));
  }, [prefs]);

  return { prefs, toggleReminder, permissionNote };
}
