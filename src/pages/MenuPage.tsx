import React, { useState, useEffect } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { DaySelector } from '@/components/student/DaySelector';
import { MealCard } from '@/components/student/MealCard';
import { MealDishesGrid } from '@/components/student/DishChip';
import { MessGuidelinesCard } from '@/components/student/MessGuidelinesCard';
import { RatingModal } from '@/components/student/RatingModal';
import { formatFriendlyDate, formatTime12h, getTodayIST } from '@/utils/dateUtils';
import { Search } from 'lucide-react';
import { mealTimingService } from '@/services/mealTimingService';

interface MenuPageProps {
  weekMenu: WeekMenu;
  initialSelectedDate?: string;
  liveAggregates: Record<string, RatingAggregate>;
  onOpenSearch: () => void;
  onNavigateWeek: (offsetDays: number) => void;
  onJumpToToday?: () => void;
}

export const MenuPage: React.FC<MenuPageProps> = ({
  weekMenu,
  initialSelectedDate,
  liveAggregates,
  onOpenSearch,
  onNavigateWeek,
  onJumpToToday,
}) => {
  const todayStr = getTodayIST();
  const availableDates = Object.keys(weekMenu.days).sort();
  const [selectedDate, setSelectedDate] = useState<string>(
    initialSelectedDate && availableDates.includes(initialSelectedDate)
      ? initialSelectedDate
      : availableDates.includes(todayStr)
      ? todayStr
      : availableDates[0] || todayStr
  );
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [viewMode, setViewMode] = useState<'cards' | 'overview'>('cards');
  const [timings, setTimings] = useState(mealTimingService.getCurrentTimings());

  useEffect(() => {
    return mealTimingService.subscribeToTimings((t) => setTimings(t));
  }, []);

  // Keep selectedDate synchronized when navigating between weeks or clicking a search result
  useEffect(() => {
    if (initialSelectedDate && availableDates.includes(initialSelectedDate)) {
      setSelectedDate(initialSelectedDate);
    } else if (!availableDates.includes(selectedDate)) {
      setSelectedDate(
        availableDates.includes(todayStr) ? todayStr : availableDates[0] || todayStr
      );
    }
  }, [weekMenu.id, initialSelectedDate]);

  const handleSelectDate = (date: string) => {
    if (availableDates.includes(date)) {
      setSelectedDate(date);
    } else if (date === todayStr && onJumpToToday) {
      onJumpToToday();
    }
  };

  const mealsForDate = weekMenu.days[selectedDate] || [];

  return (
    <div className="space-y-3.5 sm:space-y-4 pb-20">
      {/* Top Controls: Compact Single-Line Search & View Toggle */}
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenSearch}
          className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200/90 text-slate-400 hover:border-slate-300 hover:text-slate-600 shadow-2xs transition-colors"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-xs sm:text-sm truncate">Search any dish...</span>
        </button>

        <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200/80 shrink-0">
          <button
            onClick={() => setViewMode('cards')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'cards' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Daily
          </button>
          <button
            onClick={() => setViewMode('overview')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
              viewMode === 'overview' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Weekly
          </button>
        </div>
      </div>

      {/* Week & Day Selector */}
      <DaySelector
        dates={availableDates}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onPreviousWeek={() => onNavigateWeek(-7)}
        onNextWeek={() => onNavigateWeek(7)}
        weekLabel={weekMenu.label}
      />

      {/* View Mode 1: Daily Cards */}
      {viewMode === 'cards' && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {formatFriendlyDate(selectedDate)}
            </h2>
            <span className="text-[11px] text-slate-400">
              {mealsForDate.length} meals
              {weekMenu.isRecurringTemplate ? ' • Recurring' : ' • Custom'}
            </span>
          </div>

          {mealsForDate.length === 0 ? (
            <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 text-slate-500">
              No menu published yet for this date.
            </div>
          ) : (
            mealsForDate.map((meal) => (
              <MealCard
                key={meal.id}
                meal={meal}
                liveAggregate={liveAggregates[meal.id]}
                onRateClick={(m) => setSelectedMealForRating(m)}
              />
            ))
          )}
        </div>
      )}

      {/* View Mode 2: Weekly Overview (Stacked mobile cards on phones, table on desktop) */}
      {viewMode === 'overview' && (
        <div className="space-y-3">
          {/* Mobile Stacked Day Cards (zero horizontal scrolling!) */}
          <div className="sm:hidden space-y-2.5">
            {availableDates.map((dateStr) => {
              const meals = weekMenu.days[dateStr] || [];
              const isCurrentDay = dateStr === todayStr;
              const d = new Date(dateStr + 'T12:00:00Z');
              const dayLabel = d.toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              });

              return (
                <div
                  key={dateStr}
                  className={`rounded-2xl border overflow-hidden shadow-2xs ${
                    isCurrentDay
                      ? 'bg-red-50/30 border-chitkara/40'
                      : 'bg-white border-slate-200/90'
                  }`}
                >
                  <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
                    <span className="text-xs font-extrabold text-slate-900">
                      {dayLabel}
                    </span>
                    {isCurrentDay && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-chitkara bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-full">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(['breakfast', 'lunch', 'snacks', 'dinner'] as const).map((slot) => {
                      const m = meals.find((x) => x.slotId === slot);
                      if (!m) return null;
                      return (
                        <div key={slot} className="p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-700">
                              {m.name}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {formatTime12h(m.startTime)} – {formatTime12h(m.endTime)}
                            </span>
                          </div>
                          <MealDishesGrid
                            dishes={m.dishes}
                            isToday={isCurrentDay}
                            compact
                            showReviewBadge={false}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet Timetable Table */}
          <div className="hidden sm:block bg-white rounded-2xl border border-slate-200/90 shadow-subtle overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50/60">
              <h3 className="text-sm font-bold text-slate-900">
                Weekly Timetable Overview ({weekMenu.label})
              </h3>
              <p className="text-xs text-slate-500">
                All days and meal categories. &ldquo;OR&rdquo; indicates alternate-week items.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider">
                    <th className="p-3 sticky left-0 bg-slate-50 z-10 border-r border-slate-200 min-w-[96px]">
                      Day
                    </th>
                    <th className="p-3 border-r border-slate-200 min-w-[180px]">
                      Breakfast ({formatTime12h(timings.breakfast.startTime)}–{formatTime12h(timings.breakfast.endTime)})
                    </th>
                    <th className="p-3 border-r border-slate-200 min-w-[200px]">
                      Lunch ({formatTime12h(timings.lunch.startTime)}–{formatTime12h(timings.lunch.endTime)})
                    </th>
                    <th className="p-3 border-r border-slate-200 min-w-[180px]">
                      Snacks ({formatTime12h(timings.snacks.startTime)}–{formatTime12h(timings.snacks.endTime)})
                    </th>
                    <th className="p-3 min-w-[200px]">
                      Dinner ({formatTime12h(timings.dinner.startTime)}–{formatTime12h(timings.dinner.endTime)})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {availableDates.map((dateStr) => {
                    const meals = weekMenu.days[dateStr] || [];
                    const isCurrentDay = dateStr === todayStr;

                    const renderMealCell = (slot: string) => {
                      const m = meals.find((x) => x.slotId === slot);
                      if (!m) return '—';
                      return (
                        <MealDishesGrid
                          dishes={m.dishes}
                          isToday={isCurrentDay}
                          compact
                          showReviewBadge={false}
                        />
                      );
                    };

                    const d = new Date(dateStr + 'T12:00:00Z');
                    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
                    const dayNum = d.getUTCDate();

                    return (
                      <tr
                        key={dateStr}
                        className={isCurrentDay ? 'bg-red-50/40 font-medium' : 'hover:bg-slate-50/50'}
                      >
                        <td className="p-3 sticky left-0 bg-white z-10 border-r border-slate-200 font-bold text-slate-900 whitespace-nowrap align-top">
                          <div className="flex items-center gap-1.5">
                            <span>{dayName} {dayNum}</span>
                            {isCurrentDay && (
                              <span className="w-2 h-2 rounded-full bg-chitkara" title="Today" />
                            )}
                          </div>
                        </td>
                        <td className="p-2.5 border-r border-slate-200 align-top">
                          {renderMealCell('breakfast')}
                        </td>
                        <td className="p-2.5 border-r border-slate-200 align-top">
                          {renderMealCell('lunch')}
                        </td>
                        <td className="p-2.5 border-r border-slate-200 align-top">
                          {renderMealCell('snacks')}
                        </td>
                        <td className="p-2.5 align-top">
                          {renderMealCell('dinner')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Official Collapsible Mess Guidelines */}
      <MessGuidelinesCard guidelines={weekMenu.guidelines} />

      {/* Rating Modal */}
      <RatingModal
        meal={selectedMealForRating}
        isOpen={Boolean(selectedMealForRating)}
        onClose={() => setSelectedMealForRating(null)}
      />
    </div>
  );
};
