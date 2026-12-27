import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  ChevronDown,
  ChevronUp,
  LogOut,
  Loader2,
  Bell,
  Download,
  Share,
  PlusSquare,
  X,
  Mail,
} from 'lucide-react';
import { authService } from '@/services/authService';
import { mealTimingService } from '@/services/mealTimingService';
import { resolveScheduleForDate, MEAL_SLOT_ORDER, MEAL_SLOT_NAMES } from '@/config/mealTimings';
import { formatFriendlyDate, formatTime12h, getTodayIST } from '@/utils/dateUtils';
import { useTheme, ThemePreference } from '@/context/ThemeContext';
import { useMealReminders, MealReminderSlot } from '@/hooks/useMealReminders';
import { UserProfile } from '@/types/user';

interface MorePageProps {
  lastUpdatedAt?: string | null;
  onOpenAdminLogin: () => void;
  onNavigateToAdmin: () => void;
  onLoggedOut: () => void;
}

const APPEARANCE_OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Complete iOS Settings-inspired More page:
 * - Mess timings
 * - Menu last-updated timestamp (matching Today)
 * - Opt-in meal-reminder toggles (permission requested only on toggle ON)
 * - Add to Home Screen (Android prompt / iOS Safari illustrated guide)
 * - Appearance (Light | Dark | System)
 * - About + version + feedback route
 * - Administrator Login (reactive logout)
 */
export const MorePage: React.FC<MorePageProps> = ({
  lastUpdatedAt,
  onOpenAdminLogin,
  onNavigateToAdmin,
  onLoggedOut,
}) => {
  const { preference, setPreference } = useTheme();
  const { prefs, toggleReminder, permissionNote } = useMealReminders();
  const [adminUser, setAdminUser] = useState<UserProfile | null>(authService.getCurrentUser());
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [schedule, setSchedule] = useState(() => mealTimingService.getCurrentSchedule());
  const [showAllProfiles, setShowAllProfiles] = useState<boolean>(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true);

  const platform: 'ios' | 'android' | 'desktop' = (() => {
    if (typeof navigator === 'undefined') return 'desktop';
    const ua = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) return 'ios';
    if (/android/.test(ua)) return 'android';
    return 'desktop';
  })();

  useEffect(() => {
    return authService.subscribe((user) => {
      setAdminUser(user);
    });
  }, []);

  useEffect(() => {
    return mealTimingService.subscribeToSchedule((updated) => setSchedule(updated));
  }, []);

  const todayStr = getTodayIST();
  const todaySchedule = resolveScheduleForDate(todayStr, schedule);
  const timings = todaySchedule.timings;

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const isAdmin = adminUser?.role === 'admin';

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') setDeferredPrompt(null);
    } else {
      setShowIOSGuide(true);
    }
  };

  const handleLogout = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setLogoutError(null);
    try {
      await authService.logout();
      onLoggedOut();
    } catch (err: any) {
      console.error('[MorePage] Sign out failed:', err);
      setLogoutError('Could not sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const rows: Array<{ slot: MealReminderSlot; label: string; start: string; end: string }> = [
    { slot: 'breakfast', label: 'Breakfast', start: timings.breakfast.startTime, end: timings.breakfast.endTime },
    { slot: 'lunch', label: 'Lunch', start: timings.lunch.startTime, end: timings.lunch.endTime },
    { slot: 'snacks', label: 'Evening Snacks', start: timings.snacks.startTime, end: timings.snacks.endTime },
    { slot: 'dinner', label: 'Dinner', start: timings.dinner.startTime, end: timings.dinner.endTime },
  ];

  const formattedUpdated = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : null;

  return (
    <div className="space-y-6 pb-tab-bar">
      <header className="space-y-1 pt-0.5">
        <h1 className="text-large-title text-[var(--label)]">More</h1>
        <p className="text-meta text-[var(--label-secondary)]">
          {formattedUpdated ? `Menu updated ${formattedUpdated}` : 'Chitkara University Mess'}
        </p>
      </header>

      {/* Mess Timings (dynamic for today IST + expandable comparison) */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)]">
            Mess timings
          </h2>
          <span className="text-caption font-semibold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--brand)]">
            {todaySchedule.scheduleLabel}
          </span>
        </div>
        <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {rows.map((row) => (
            <div key={row.slot} className="px-4 min-h-[52px] py-3 flex items-center justify-between gap-3">
              <span className="text-body text-[var(--label)]">{row.label}</span>
              <span className="text-meta text-[var(--label-secondary)] tabular-nums shrink-0">
                {formatTime12h(row.start)} – {formatTime12h(row.end)}
              </span>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowAllProfiles((v) => !v)}
            aria-expanded={showAllProfiles}
            className="w-full px-4 min-h-[48px] py-2.5 flex items-center justify-between gap-2 text-meta font-medium text-[var(--brand)] ios-press"
          >
            <span>{showAllProfiles ? 'Hide full schedule' : 'View weekday & weekend hours'}</span>
            {showAllProfiles ? (
              <ChevronUp className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            )}
          </button>
          {showAllProfiles && (
            <div className="px-4 py-3.5 bg-[var(--surface-secondary)] space-y-3.5 text-meta">
              <div className="space-y-1.5">
                <p className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)]">
                  Weekday (Mon – Fri)
                </p>
                {MEAL_SLOT_ORDER.map((slot) => (
                  <div key={`wk-${slot}`} className="flex items-center justify-between gap-2">
                    <span className="text-[var(--label)]">{MEAL_SLOT_NAMES[slot]}</span>
                    <span className="text-[var(--label-secondary)] tabular-nums">
                      {formatTime12h(schedule.weekday[slot].start)} – {formatTime12h(schedule.weekday[slot].end)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="h-px bg-[var(--separator)]" />
              <div className="space-y-1.5">
                <p className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)]">
                  Weekend &amp; Holidays (Sat, Sun)
                </p>
                {MEAL_SLOT_ORDER.map((slot) => (
                  <div key={`we-${slot}`} className="flex items-center justify-between gap-2">
                    <span className="text-[var(--label)]">{MEAL_SLOT_NAMES[slot]}</span>
                    <span className="text-[var(--label-secondary)] tabular-nums">
                      {formatTime12h(schedule.weekendAndHoliday[slot].start)} – {formatTime12h(schedule.weekendAndHoliday[slot].end)}
                    </span>
                  </div>
                ))}
              </div>
              {schedule.holidays.length > 0 && (
                <>
                  <div className="h-px bg-[var(--separator)]" />
                  <div className="space-y-1">
                    <p className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)]">
                      University Holidays
                    </p>
                    <p className="text-caption text-[var(--label-secondary)]">
                      {schedule.holidays.map((d) => formatFriendlyDate(d)).join(', ')}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Meal-Reminder Notifications */}
      <section className="space-y-2">
        <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] px-1">
          Meal reminders
        </h2>
        <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {rows.map((row) => {
            const checked = prefs[row.slot];
            return (
              <button
                key={row.slot}
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={`${row.label} reminder`}
                onClick={() => toggleReminder(row.slot)}
                className="w-full px-4 min-h-[52px] py-3 flex items-center justify-between gap-3 text-left ios-press"
              >
                <span className="inline-flex items-center gap-2.5 text-body text-[var(--label)]">
                  <Bell className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} aria-hidden="true" />
                  <span>{row.label}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="w-[46px] h-[28px] rounded-full p-[3px] transition-colors duration-200 flex items-center shrink-0"
                  style={{
                    backgroundColor: checked ? 'var(--brand-fill)' : 'var(--surface-tertiary)',
                  }}
                >
                  <span
                    className={`w-[22px] h-[22px] rounded-full bg-white shadow-xs transition-transform duration-200 ${
                      checked ? 'translate-x-[18px]' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>
        {permissionNote && (
          <p className="text-caption text-[var(--label-secondary)] px-1">{permissionNote}</p>
        )}
      </section>

      {/* Appearance */}
      <section className="space-y-2">
        <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] px-1">
          Appearance
        </h2>
        <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] p-2">
          <div
            role="radiogroup"
            aria-label="Appearance"
            className="grid grid-cols-3 bg-[var(--surface-tertiary)] p-[3px] rounded-[12px]"
          >
            {APPEARANCE_OPTIONS.map((opt) => {
              const selected = preference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPreference(opt.id)}
                  className={`min-h-[44px] rounded-[9px] text-meta font-semibold transition-all duration-150 ${
                    selected
                      ? 'bg-[var(--surface)] text-[var(--label)] shadow-[0_1px_3px_rgba(0,0,0,0.12)]'
                      : 'text-[var(--label-secondary)] hover:text-[var(--label)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Install & About */}
      <section className="space-y-2">
        <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] px-1">
          App &amp; about
        </h2>
        <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {!isStandalone && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full px-4 min-h-[52px] py-3 flex items-center justify-between gap-3 text-left ios-press"
            >
              <span className="inline-flex items-center gap-2.5 text-body text-[var(--label)]">
                <Download className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} aria-hidden="true" />
                <span>Add to Home Screen</span>
              </span>
              <ChevronRight className="w-5 h-5 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
            </button>
          )}
          <a
            href="mailto:support@messsync.app?subject=MessSync%20Feedback"
            className="w-full px-4 min-h-[56px] py-3 flex items-center justify-between gap-3 text-left ios-press"
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Mail className="w-4 h-4 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="min-w-0">
                <span className="text-body text-[var(--label)] block leading-tight">Send feedback</span>
                <span className="text-caption text-[var(--label-secondary)] block truncate">
                  Opens email · support@messsync.app
                </span>
              </span>
            </span>
            <ChevronRight className="w-5 h-5 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
          </a>
          <div className="px-4 min-h-[52px] py-3 flex items-center justify-between gap-3">
            <span className="text-body text-[var(--label)]">About MessSync</span>
            <span className="text-meta text-[var(--label-secondary)] shrink-0">
              v1.0 · Chitkara Mess
            </span>
          </div>
        </div>
      </section>

      {/* Administrator */}
      <section className="space-y-2">
        {logoutError && (
          <p role="alert" className="text-meta px-1" style={{ color: 'var(--error)' }}>
            {logoutError}
          </p>
        )}
        <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={onNavigateToAdmin}
                className="w-full px-4 min-h-[52px] py-3 flex items-center justify-between gap-3 text-left ios-press"
              >
                <span className="text-body text-[var(--label)]">Admin Dashboard</span>
                <ChevronRight className="w-5 h-5 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleLogout}
                className="w-full px-4 min-h-[52px] py-3 flex items-center justify-between gap-3 text-left ios-press disabled:opacity-60"
                style={{ color: 'var(--error)' }}
              >
                <span className="text-body font-medium">
                  {isSigningOut ? 'Signing out…' : 'Sign out'}
                </span>
                {isSigningOut ? (
                  <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                ) : (
                  <LogOut className="w-5 h-5 shrink-0" strokeWidth={1.75} />
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="w-full px-4 min-h-[52px] py-3 flex items-center justify-between gap-3 text-left ios-press"
            >
              <span className="text-body text-[var(--label)]">Administrator Login</span>
              <ChevronRight className="w-5 h-5 text-[var(--label-secondary)] shrink-0" strokeWidth={1.75} />
            </button>
          )}
        </div>
      </section>

      {/* iOS Safari Install Guide Sheet */}
      {showIOSGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[2px] ios-backdrop-in"
            onClick={() => setShowIOSGuide(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Add to Home Screen instructions"
          >
            <div
              className="w-full max-w-md bg-[var(--surface)] rounded-t-[24px] sm:rounded-[20px] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-sheet)] space-y-4 ios-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-headline text-[var(--label)]">Add to Home Screen</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close instructions"
                  className="w-11 h-11 rounded-full bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--label-secondary)]"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
              {platform === 'ios' ? (
                <ol className="space-y-3 text-meta text-[var(--label)]">
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">1</span>
                    <span>Open MessSync in <strong>Safari</strong> on iPhone or iPad.</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">2</span>
                    <span className="inline-flex items-center gap-1 flex-wrap">
                      Tap <strong>Share</strong> <Share className="w-4 h-4 text-[var(--brand)]" strokeWidth={1.75} /> in the toolbar.
                    </span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">3</span>
                    <span className="inline-flex items-center gap-1 flex-wrap">
                      Tap <strong>Add to Home Screen</strong> <PlusSquare className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} /> then <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              ) : platform === 'android' ? (
                <ol className="space-y-3 text-meta text-[var(--label)]">
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">1</span>
                    <span>Open MessSync in <strong>Chrome</strong> on Android.</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">2</span>
                    <span>Tap the <strong>⋮ menu</strong> at the top right.</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">3</span>
                    <span>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</span>
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3 text-meta text-[var(--label)]">
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">1</span>
                    <span>In <strong>Chrome</strong> or <strong>Edge</strong>, look for the install icon on the right side of the address bar.</span>
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] text-[var(--brand)] font-bold flex items-center justify-center shrink-0">2</span>
                    <span>Or open browser menu and choose <strong>Install MessSync</strong>.</span>
                  </li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[48px] rounded-[14px] text-body font-semibold text-white ios-press"
                style={{ backgroundColor: 'var(--brand-fill)' }}
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
