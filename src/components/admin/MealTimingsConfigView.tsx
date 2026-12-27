import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Save,
  CalendarPlus,
  Trash2,
  Plus,
  Calendar,
  Clock,
} from 'lucide-react';
import {
  DEFAULT_SCHEDULE_CONFIG,
  DynamicMealScheduleConfig,
  MEAL_SLOT_NAMES,
  MEAL_SLOT_ORDER,
  MealSlotKey,
  cloneScheduleConfig,
  isValidISODate,
  validateScheduleConfig,
} from '@/config/mealTimings';
import { mealTimingService, normalizeWeekMenuTimings } from '@/services/mealTimingService';
import { formatFriendlyDate, formatTime12h } from '@/utils/dateUtils';
import { authService } from '@/services/authService';
import { WeekMenu } from '@/types/menu';

interface MealTimingsConfigViewProps {
  currentWeekMenu?: WeekMenu;
  onMenuUpdated?: (menu: WeekMenu) => void;
}

export const MealTimingsConfigView: React.FC<MealTimingsConfigViewProps> = ({
  currentWeekMenu,
  onMenuUpdated,
}) => {
  const [schedule, setSchedule] = useState<DynamicMealScheduleConfig>(() =>
    mealTimingService.getCurrentSchedule()
  );
  const [newHolidayDate, setNewHolidayDate] = useState<string>('');
  const [overrideDate, setOverrideDate] = useState<string>('');
  const [overrideLabel, setOverrideLabel] = useState<string>('');
  const [overrideSlot, setOverrideSlot] = useState<MealSlotKey>('breakfast');
  const [overrideStart, setOverrideStart] = useState<string>('08:00');
  const [overrideEnd, setOverrideEnd] = useState<string>('09:30');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const currentUser = authService.getCurrentUser();
  const adminEmail = currentUser?.email || '';

  useEffect(() => {
    mealTimingService.getSchedule().then((loaded) => {
      setSchedule(loaded);
    });
  }, []);

  const clearNotes = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleProfileTimeChange = (
    profile: 'weekday' | 'weekendAndHoliday',
    slot: MealSlotKey,
    field: 'start' | 'end',
    value: string
  ) => {
    clearNotes();
    setSchedule((prev) => ({
      ...prev,
      [profile]: {
        ...prev[profile],
        [slot]: {
          ...prev[profile][slot],
          [field]: value,
        },
      },
    }));
  };

  const handleAddHoliday = () => {
    clearNotes();
    const d = newHolidayDate.trim();
    if (!isValidISODate(d)) {
      setErrorMessage('Select a valid university holiday date (YYYY-MM-DD).');
      return;
    }
    if (schedule.holidays.includes(d)) {
      setErrorMessage(`${formatFriendlyDate(d)} is already listed as a holiday.`);
      return;
    }
    setSchedule((prev) => ({
      ...prev,
      holidays: [...prev.holidays, d].sort(),
    }));
    setNewHolidayDate('');
  };

  const handleRemoveHoliday = (dateStr: string) => {
    clearNotes();
    setSchedule((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((d) => d !== dateStr),
    }));
  };

  const handleAddOverride = () => {
    clearNotes();
    const d = overrideDate.trim();
    if (!isValidISODate(d)) {
      setErrorMessage('Select a valid date for the timing override.');
      return;
    }
    if (overrideStart >= overrideEnd) {
      setErrorMessage('Override start time must be strictly before end time.');
      return;
    }
    setSchedule((prev) => {
      const existing = prev.dateOverrides[d] || {};
      return {
        ...prev,
        dateOverrides: {
          ...prev.dateOverrides,
          [d]: {
            ...existing,
            ...(overrideLabel.trim() ? { label: overrideLabel.trim() } : {}),
            [overrideSlot]: { start: overrideStart, end: overrideEnd },
          },
        },
      };
    });
    setSuccessMessage(
      `Added ${MEAL_SLOT_NAMES[overrideSlot]} override for ${formatFriendlyDate(d)}. Click "Save & Publish Schedule" to apply.`
    );
  };

  const handleRemoveOverride = (dateStr: string) => {
    clearNotes();
    setSchedule((prev) => {
      const next = { ...prev.dateOverrides };
      delete next[dateStr];
      return { ...prev, dateOverrides: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    clearNotes();

    const check = validateScheduleConfig(schedule);
    if (!check.valid) {
      setIsSaving(false);
      setErrorMessage(check.error || 'Invalid schedule values.');
      return;
    }

    try {
      const res = await mealTimingService.updateSchedule(schedule, adminEmail);
      if (!res.success) {
        throw new Error(res.error || 'Failed to save schedule.');
      }

      if (currentWeekMenu) {
        onMenuUpdated?.(normalizeWeekMenuTimings(currentWeekMenu, schedule));
      }

      setSuccessMessage(
        'Dynamic meal schedule saved to Firestore and synchronized across all student devices.'
      );
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error saving schedule.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    clearNotes();
    setSchedule(cloneScheduleConfig(DEFAULT_SCHEDULE_CONFIG));
    setSuccessMessage(
      'Reset to official weekday & weekend defaults. Click "Save & Publish Schedule" to publish.'
    );
  };

  const renderProfileGrid = (
    profile: 'weekday' | 'weekendAndHoliday',
    title: string,
    subtitle: string
  ) => (
    <div className="space-y-3">
      <div>
        <h3 className="text-[15px] font-bold text-[var(--text-primary)]">{title}</h3>
        <p className="text-[12px] text-[var(--text-secondary)]">{subtitle}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {MEAL_SLOT_ORDER.map((slot) => {
          const win = schedule[profile][slot];
          return (
            <div
              key={`${profile}-${slot}`}
              className="p-4 rounded-[16px] border border-[var(--separator)] bg-[var(--surface-secondary)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[14px] text-[var(--text-primary)]">
                  {MEAL_SLOT_NAMES[slot]}
                </span>
                <span className="text-[12px] font-semibold text-[var(--accent)] tabular-nums">
                  {formatTime12h(win.start)} – {formatTime12h(win.end)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase block mb-1">
                    Start
                  </label>
                  <input
                    type="time"
                    value={win.start}
                    onChange={(e) => handleProfileTimeChange(profile, slot, 'start', e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] text-[14px] font-medium text-[var(--text-primary)] bg-[var(--surface-primary)] focus:outline-hidden focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase block mb-1">
                    End
                  </label>
                  <input
                    type="time"
                    value={win.end}
                    onChange={(e) => handleProfileTimeChange(profile, slot, 'end', e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] text-[14px] font-medium text-[var(--text-primary)] bg-[var(--surface-primary)] focus:outline-hidden focus:border-[var(--accent)]"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const overrideEntries = Object.entries(schedule.dateOverrides).sort(([a], [b]) =>
    a.localeCompare(b)
  );

  return (
    <div className="bg-[var(--surface-primary)] rounded-[20px] p-5 sm:p-6 border border-[var(--separator)] shadow-[var(--shadow-card)] space-y-6">
      <div>
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
          <Clock className="w-3.5 h-3.5" />
          <span>Dynamic Day-Based Scheduling (IST)</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight mt-1">
          Meal Timings &amp; Holidays
        </h2>
        <p className="text-[13px] text-[var(--text-secondary)] mt-1">
          Priority: Date Override → University Holiday → Weekend (Sat/Sun) → Regular Weekday. All times use <strong>Asia/Kolkata</strong>.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="p-3.5 rounded-[14px] bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[13px] font-medium flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-[14px] bg-red-500/10 border border-red-500/25 text-[var(--accent)] text-[13px] font-medium flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-7">
        {renderProfileGrid(
          'weekday',
          'Regular Weekday Schedule',
          'Monday through Friday, excluding declared university holidays.'
        )}

        <div className="h-px bg-[var(--separator)]" />

        {renderProfileGrid(
          'weekendAndHoliday',
          'Weekend & Holiday Schedule',
          'Saturday, Sunday, and any university-declared holiday listed below.'
        )}

        <div className="h-px bg-[var(--separator)]" />

        {/* University Holidays */}
        <div className="space-y-3">
          <div>
            <h3 className="text-[15px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-[var(--accent)]" />
              <span>University-Declared Holidays</span>
            </h3>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Add official university holidays manually. Declared dates automatically switch to Weekend &amp; Holiday timings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={newHolidayDate}
              onChange={(e) => setNewHolidayDate(e.target.value)}
              aria-label="Select holiday date"
              className="min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] bg-[var(--surface-secondary)] text-[14px] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={handleAddHoliday}
              className="min-h-[44px] px-4 rounded-[10px] bg-[var(--surface-secondary)] hover:opacity-85 border border-[var(--separator)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 ios-press"
            >
              <CalendarPlus className="w-4 h-4 text-[var(--accent)]" />
              <span>Add Holiday</span>
            </button>
          </div>

          {schedule.holidays.length === 0 ? (
            <p className="text-[12px] text-[var(--text-secondary)]">
              No university holidays declared yet.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {schedule.holidays.map((d) => (
                <span
                  key={d}
                  className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full bg-[var(--surface-secondary)] border border-[var(--separator)] text-[12px] font-medium text-[var(--text-primary)]"
                >
                  <span>
                    {formatFriendlyDate(d)} ({d})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveHoliday(d)}
                    aria-label={`Remove holiday ${d}`}
                    className="w-7 h-7 rounded-full hover:bg-red-500/15 text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="h-px bg-[var(--separator)]" />

        {/* Date-Specific Timing Overrides */}
        <div className="space-y-3">
          <div>
            <h3 className="text-[15px] font-bold text-[var(--text-primary)]">
              Date-Specific Timing Overrides
            </h3>
            <p className="text-[12px] text-[var(--text-secondary)]">
              Highest priority — overrides holiday, weekend, or weekday timings for a single date.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="date"
              value={overrideDate}
              onChange={(e) => setOverrideDate(e.target.value)}
              aria-label="Override date"
              className="min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] bg-[var(--surface-secondary)] text-[13px] text-[var(--text-primary)]"
            />
            <select
              value={overrideSlot}
              onChange={(e) => setOverrideSlot(e.target.value as MealSlotKey)}
              aria-label="Override meal slot"
              className="min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] bg-[var(--surface-secondary)] text-[13px] text-[var(--text-primary)]"
            >
              {MEAL_SLOT_ORDER.map((s) => (
                <option key={s} value={s}>
                  {MEAL_SLOT_NAMES[s]}
                </option>
              ))}
            </select>
            <input
              type="time"
              value={overrideStart}
              onChange={(e) => setOverrideStart(e.target.value)}
              aria-label="Override start time"
              className="min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] bg-[var(--surface-secondary)] text-[13px] text-[var(--text-primary)]"
            />
            <input
              type="time"
              value={overrideEnd}
              onChange={(e) => setOverrideEnd(e.target.value)}
              aria-label="Override end time"
              className="min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] bg-[var(--surface-secondary)] text-[13px] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={handleAddOverride}
              className="min-h-[44px] px-4 rounded-[10px] bg-[var(--surface-secondary)] border border-[var(--separator)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 ios-press"
            >
              <Plus className="w-4 h-4 text-[var(--accent)]" />
              <span>Add Override</span>
            </button>
          </div>

          <input
            type="text"
            value={overrideLabel}
            onChange={(e) => setOverrideLabel(e.target.value)}
            placeholder="Optional note (e.g. Exam day early breakfast)"
            className="w-full sm:max-w-sm min-h-[44px] px-3 py-2 rounded-[10px] border border-[var(--separator)] bg-[var(--surface-secondary)] text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
          />

          {overrideEntries.length > 0 && (
            <div className="space-y-2">
              {overrideEntries.map(([dateStr, ov]) => (
                <div
                  key={dateStr}
                  className="p-3 rounded-[12px] border border-[var(--separator)] bg-[var(--surface-secondary)] flex items-center justify-between gap-3 flex-wrap"
                >
                  <div className="space-y-0.5 text-[12px]">
                    <p className="font-bold text-[var(--text-primary)]">
                      {formatFriendlyDate(dateStr)} ({dateStr})
                      {ov.label ? ` · ${ov.label}` : ''}
                    </p>
                    <p className="text-[var(--text-secondary)] tabular-nums">
                      {MEAL_SLOT_ORDER.filter((s) => Boolean(ov[s]))
                        .map(
                          (s) =>
                            `${MEAL_SLOT_NAMES[s]} ${formatTime12h(ov[s]!.start)}–${formatTime12h(ov[s]!.end)}`
                        )
                        .join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveOverride(dateStr)}
                    aria-label={`Remove override for ${dateStr}`}
                    className="min-w-[40px] min-h-[40px] rounded-[10px] hover:bg-red-500/15 text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[46px] px-4 rounded-[12px] bg-[var(--surface-secondary)] border border-[var(--separator)] text-[var(--text-primary)] font-semibold text-[13px] flex items-center gap-1.5 ios-press"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset to Official Defaults</span>
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="min-h-[46px] px-5 rounded-[12px] bg-[var(--accent)] text-white font-semibold text-[13px] flex items-center gap-2 ios-press disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving…' : 'Save & Publish Schedule'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
