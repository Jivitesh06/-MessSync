import React, { useState, useEffect } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { DaySelector } from '@/components/student/DaySelector';
import { MealSection } from '@/components/student/MealSection';
import { FoodGrid } from '@/components/student/FoodGrid';
import { MessGuidelinesCard } from '@/components/student/MessGuidelinesCard';
import { RatingModal } from '@/components/student/RatingModal';
import { formatFriendlyDate, formatTime12h, getTodayIST } from '@/utils/dateUtils';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';

interface MenuPageProps {
  weekMenu: WeekMenu;
  initialSelectedDate?: string;
  liveAggregates: Record<string, RatingAggregate>;
  onOpenSearch: () => void;
  onNavigateWeek: (offsetDays: number) => void;
  onJumpToToday?: () => void;
}

/**
 * Dedicated Menu page containing complete Day and Week views from one shared Firestore source.
 * Uses expandable weekday sections for Week view (zero horizontal-scroll tables on mobile).
 */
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

  const resolveInitialDate = () =>
    initialSelectedDate && availableDates.includes(initialSelectedDate)
      ? initialSelectedDate
      : availableDates.includes(todayStr)
      ? todayStr
      : availableDates[0] || todayStr;

  const [selectedDate, setSelectedDate] = useState<string>(resolveInitialDate);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [expandedDay, setExpandedDay] = useState<string>(resolveInitialDate);
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [ratingRefreshKey, setRatingRefreshKey] = useState<number>(0);

  useEffect(() => {
    if (initialSelectedDate && availableDates.includes(initialSelectedDate)) {
      setSelectedDate(initialSelectedDate);
      setExpandedDay(initialSelectedDate);
    } else if (!availableDates.includes(selectedDate)) {
      const next = availableDates.includes(todayStr)
        ? todayStr
        : availableDates[0] || todayStr;
      setSelectedDate(next);
      setExpandedDay(next);
    }
  }, [weekMenu.id, initialSelectedDate]);

  const handleSelectDate = (date: string) => {
    if (availableDates.includes(date)) {
      setSelectedDate(date);
      setExpandedDay(date);
    } else if (date === todayStr && onJumpToToday) {
      onJumpToToday();
    }
  };

  const mealsForDate = weekMenu.days[selectedDate] || [];

  return (
    <div className="space-y-4 pb-24">
      {/* Top Controls: Search + Day/Week Segmented Control */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex-1 min-w-0 flex items-center gap-2 h-10 px-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span className="text-sm truncate">Search dishes</span>
        </button>

        <div
          role="tablist"
          aria-label="Menu view mode"
          className="inline-flex items-center bg-slate-200/70 dark:bg-slate-800 p-1 rounded-2xl shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'day'}
            onClick={() => setViewMode('day')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              viewMode === 'day'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Day
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'week'}
            onClick={() => setViewMode('week')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              viewMode === 'week'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Week
          </button>
        </div>
      </div>

      {/* Horizontal Mon–Sun Date Selector */}
      <DaySelector
        dates={availableDates}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onPreviousWeek={() => onNavigateWeek(-7)}
        onNextWeek={() => onNavigateWeek(7)}
        onJumpToToday={onJumpToToday}
        weekLabel={weekMenu.label}
      />

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <div className="space-y-3">
          {mealsForDate.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 text-center border border-slate-200/75 dark:border-slate-800">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No menu published for this date.
              </p>
            </div>
          ) : (
            mealsForDate.map((meal) => (
              <MealSection
                key={meal.id}
                meal={meal}
                liveAggregate={liveAggregates[meal.id]}
                onRateClick={(m) => setSelectedMealForRating(m)}
                variant="standard"
                ratingRefreshKey={ratingRefreshKey}
              />
            ))
          )}
        </div>
      )}

      {/* WEEK VIEW: Expandable Weekday Sections (no horizontal scrolling tables) */}
      {viewMode === 'week' && (
        <div className="space-y-2.5">
          {availableDates.map((dateStr) => {
            const meals = weekMenu.days[dateStr] || [];
            const isToday = dateStr === todayStr;
            const isExpanded = expandedDay === dateStr;
            const d = new Date(dateStr + 'T12:00:00Z');
            const weekdayTitle = d.toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            });

            return (
              <section
                key={dateStr}
                className={`rounded-2xl border overflow-hidden transition-colors ${
                  isToday
                    ? 'bg-white dark:bg-slate-900 border-chitkara/40'
                    : 'bg-white dark:bg-slate-900 border-slate-200/75 dark:border-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedDay(isExpanded ? '' : dateStr)}
                  aria-expanded={isExpanded}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[15px] font-semibold text-slate-900 dark:text-white truncate">
                      {weekdayTitle}
                    </span>
                    {isToday && (
                      <span className="text-[11px] font-semibold text-chitkara dark:text-red-300 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 rounded-full shrink-0">
                        Today
                      </span>
                    )}
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </button>

                {isExpanded && (
                  <div className="px-3.5 pb-4 pt-1 space-y-4 border-t border-slate-100 dark:border-slate-800">
                    {meals.map((meal) => (
                      <div key={meal.id} className="space-y-2 pt-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {meal.name}
                          </h3>
                          <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                            {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
                          </span>
                        </div>
                        <FoodGrid
                          dishes={meal.dishes}
                          isToday={isToday}
                          compact
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Single Collapsible Guidelines Note (explains "/" alternate-week availability once) */}
      <MessGuidelinesCard guidelines={weekMenu.guidelines} />

      {/* Rating Modal */}
      <RatingModal
        meal={selectedMealForRating}
        isOpen={Boolean(selectedMealForRating)}
        onClose={() => setSelectedMealForRating(null)}
        onRatingSubmitted={() => {
          setRatingRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
};
