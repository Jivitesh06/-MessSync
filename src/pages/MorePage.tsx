import React, { useEffect, useState } from 'react';
import { ChevronRight, LogOut } from 'lucide-react';
import { authService } from '@/services/authService';
import { mealTimingService } from '@/services/mealTimingService';
import { formatTime12h } from '@/utils/dateUtils';

interface MorePageProps {
  onOpenAdminLogin: () => void;
  onNavigateToAdmin: () => void;
}

/**
 * iOS Settings-inspired More page containing strictly:
 * 1. Mess Timings (from centralized config)
 * 2. Administrator Login
 */
export const MorePage: React.FC<MorePageProps> = ({
  onOpenAdminLogin,
  onNavigateToAdmin,
}) => {
  const isAdmin = authService.isAdmin();
  const [timings, setTimings] = useState(mealTimingService.getCurrentTimings());

  useEffect(() => {
    return mealTimingService.subscribeToTimings((updated) => setTimings(updated));
  }, []);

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

      {/* Section B: Administrator Login */}
      <section>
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
                onClick={async () => {
                  await authService.logout();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left text-[var(--accent)] ios-press"
              >
                <span className="text-[16px] font-medium">Sign out</span>
                <LogOut className="w-[17px] h-[17px] shrink-0" />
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
