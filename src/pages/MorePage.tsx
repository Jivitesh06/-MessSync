import React, { useEffect, useState } from 'react';
import { ChevronRight, LogOut, Loader2 } from 'lucide-react';
import { authService } from '@/services/authService';
import { mealTimingService } from '@/services/mealTimingService';
import { formatTime12h } from '@/utils/dateUtils';
import { useTheme, ThemePreference } from '@/context/ThemeContext';
import { UserProfile } from '@/types/user';

interface MorePageProps {
  onOpenAdminLogin: () => void;
  onNavigateToAdmin: () => void;
  onLoggedOut: () => void;
}

const APPEARANCE_OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

/**
 * iOS Settings-inspired More page:
 * 1. Mess Timings
 * 2. Appearance (Light | Dark | System)
 * 3. Administrator Login (reactively synchronized with adminAuth)
 */
export const MorePage: React.FC<MorePageProps> = ({
  onOpenAdminLogin,
  onNavigateToAdmin,
  onLoggedOut,
}) => {
  const { preference, setPreference } = useTheme();
  const [adminUser, setAdminUser] = useState<UserProfile | null>(authService.getCurrentUser());
  const [isSigningOut, setIsSigningOut] = useState<boolean>(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [timings, setTimings] = useState(mealTimingService.getCurrentTimings());

  useEffect(() => {
    return authService.subscribe((user) => {
      setAdminUser(user);
    });
  }, []);

  useEffect(() => {
    return mealTimingService.subscribeToTimings((updated) => setTimings(updated));
  }, []);

  const isAdmin = adminUser?.role === 'admin';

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

  const rows = [
    { label: 'Breakfast', start: timings.breakfast.startTime, end: timings.breakfast.endTime },
    { label: 'Lunch', start: timings.lunch.startTime, end: timings.lunch.endTime },
    { label: 'Evening Snacks', start: timings.snacks.startTime, end: timings.snacks.endTime },
    { label: 'Dinner', start: timings.dinner.startTime, end: timings.dinner.endTime },
  ];

  return (
    <div className="space-y-6 pb-tab-bar">
      <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none pt-0.5">
        More
      </h1>

      {/* Section A: Mess Timings */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] px-1">
          Mess timings
        </h2>

        <div className="bg-[var(--surface-primary)] rounded-[18px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {rows.map((row) => (
            <div
              key={row.label}
              className="px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <span className="text-[16px] font-medium text-[var(--text-primary)] tracking-[-0.01em]">
                {row.label}
              </span>
              <span className="text-[15px] text-[var(--text-secondary)] tabular-nums shrink-0">
                {formatTime12h(row.start)} – {formatTime12h(row.end)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Section B: Appearance */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] px-1">
          Appearance
        </h2>

        <div className="bg-[var(--surface-primary)] rounded-[18px] shadow-[var(--shadow-card)] p-2">
          <div
            role="radiogroup"
            aria-label="Appearance"
            className="grid grid-cols-3 bg-[var(--surface-tertiary)] p-[3px] rounded-[11px]"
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
                  className={`min-h-[36px] rounded-[9px] text-[13px] font-semibold transition-all duration-150 ${
                    selected
                      ? 'bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section C: Administrator */}
      <section className="space-y-2">
        {logoutError && (
          <p className="text-[13px] text-[var(--accent)] px-1">{logoutError}</p>
        )}

        <div className="bg-[var(--surface-primary)] rounded-[18px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={onNavigateToAdmin}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left ios-press"
              >
                <span className="text-[16px] font-medium text-[var(--text-primary)] tracking-[-0.01em]">
                  Admin Dashboard
                </span>
                <ChevronRight className="w-[18px] h-[18px] text-[var(--text-tertiary)] shrink-0" />
              </button>
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleLogout}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-[var(--accent)] ios-press disabled:opacity-60"
              >
                <span className="text-[16px] font-medium">
                  {isSigningOut ? 'Signing out...' : 'Sign out'}
                </span>
                {isSigningOut ? (
                  <Loader2 className="w-[17px] h-[17px] animate-spin shrink-0" />
                ) : (
                  <LogOut className="w-[17px] h-[17px] shrink-0" />
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left ios-press"
            >
              <span className="text-[16px] font-medium text-[var(--text-primary)] tracking-[-0.01em]">
                Administrator Login
              </span>
              <ChevronRight className="w-[18px] h-[18px] text-[var(--text-tertiary)] shrink-0" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
