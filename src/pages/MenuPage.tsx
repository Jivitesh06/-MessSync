import React, { useState, useEffect } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { DaySelector } from '@/components/student/DaySelector';
import { MealSection } from '@/components/student/MealSection';
import { FoodGrid } from '@/components/student/FoodGrid';
import { MessGuidelinesCard } from '@/components/student/MessGuidelinesCard';
import { RatingModal } from '@/components/student/RatingModal';
import { formatTime12h, getTodayIST } from '@/utils/dateUtils';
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
 * Apple-inspired Menu page with large title, native Day | Week segmented control,
 * crisp 7-day selector, shared FoodGrid tiles, and expandable weekday sections.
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
    <div className="space-y-4 pb-tab-bar">
      {/* Large iOS Page Title + Native Search Trigger */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none">
          Menu
        </h1>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search dishes"
          className="w-9 h-9 rounded-full bg-[var(--surface-primary)] shadow-[var(--shadow-card)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] ios-press"
        >
          <Search className="w-[17px] h-[17px]" />
        </button>
      </div>

      {/* Native iOS Segmented Control */}
      <div
        role="tablist"
        aria-label="Menu view mode"
        className="grid grid-cols-2 bg-[var(--surface-tertiary)] p-[3px] rounded-[11px]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'day'}
          onClick={() => setViewMode('day')}
          className={`h-[32px] rounded-[9px] text-[13px] font-semibold transition-all duration-150 ${
            viewMode === 'day'
              ? 'bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Day
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'week'}
          onClick={() => setViewMode('week')}
          className={`h-[32px] rounded-[9px] text-[13px] font-semibold transition-all duration-150 ${
            viewMode === 'week'
              ? 'bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Week
        </button>
      </div>

      {/* Date Selector */}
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
        <div key={selectedDate} className="space-y-3.5 ios-fade-in">
          {mealsForDate.length === 0 ? (
            <div className="bg-[var(--surface-primary)] rounded-[20px] p-8 text-center shadow-[var(--shadow-card)]">
              <p className="text-[14px] text-[var(--text-secondary)]">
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

      {/* WEEK VIEW: Expandable Weekday Sections */}
      {viewMode === 'week' && (
        <div className="space-y-2.5 ios-fade-in">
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
                className="rounded-[20px] bg-[var(--surface-primary)] shadow-[var(--shadow-card)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedDay(isExpanded ? '' : dateStr)}
                  aria-expanded={isExpanded}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left ios-press"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[16px] font-semibold text-[var(--text-primary)] tracking-[-0.01em] truncate">
                      {weekdayTitle}
                    </span>
                    {isToday && (
                      <span className="text-[11px] font-semibold text-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 rounded-full shrink-0">
                        Today
                      </span>
                    )}
                  </div>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                  )}
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 space-y-4 border-t border-[var(--separator)] ios-fade-in">
                    {meals.map((meal) => (
                      <div key={meal.id} className="space-y-2.5 pt-2.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[15px] font-semibold text-[var(--text-primary)] tracking-[-0.01em]">
                            {meal.name}
                          </h3>
                          <span className="text-[12px] text-[var(--text-secondary)] tabular-nums shrink-0">
                            {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
                          </span>
                        </div>
                        <FoodGrid dishes={meal.dishes} isToday={isToday} compact />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <MessGuidelinesCard guidelines={weekMenu.guidelines} />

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
