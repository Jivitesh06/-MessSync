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
 * Simplified More page with strictly two sections:
 * A. Mess Timings (from centralized configuration)
 * B. Administrator Login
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
    <div className="space-y-6 pb-24">
      {/* Section A: Mess Timings */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 px-1">
          Mess Timings
        </h2>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {rows.map((row) => (
            <div
              key={row.label}
              className="px-4 py-3.5 flex items-center justify-between gap-3"
            >
              <span className="text-[15px] font-medium text-slate-900 dark:text-slate-100">
                {row.label}
              </span>
              <span className="text-sm text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                {formatTime12h(row.start)} – {formatTime12h(row.end)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Section B: Administrator Login */}
      <section className="space-y-2.5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {isAdmin ? (
            <>
              <button
                type="button"
                onClick={onNavigateToAdmin}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
              >
                <span className="text-[15px] font-medium text-slate-900 dark:text-slate-100">
                  Admin Dashboard
                </span>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  await authService.logout();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-chitkara dark:text-red-400"
              >
                <span className="text-[15px] font-medium">Sign out</span>
                <LogOut className="w-4 h-4 shrink-0" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="text-[15px] font-medium text-slate-900 dark:text-slate-100">
                Administrator Login
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
