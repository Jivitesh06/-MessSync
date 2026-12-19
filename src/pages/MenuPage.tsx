import React, { useState, useEffect } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { DaySelector } from '@/components/student/DaySelector';
import { MealSection } from '@/components/student/MealSection';
import { MessGuidelinesCard } from '@/components/student/MessGuidelinesCard';
import { RatingModal } from '@/components/student/RatingModal';
import { getTodayIST } from '@/utils/dateUtils';
import { Search } from 'lucide-react';

interface MenuPageProps {
  weekMenu: WeekMenu;
  initialSelectedDate?: string;
  liveAggregates: Record<string, RatingAggregate>;
  onOpenSearch: () => void;
  onNavigateWeek: (offsetDays: number) => void;
  onJumpToToday?: () => void;
}

/**
 * Simplified Menu page: tap any date in the Mon–Sun strip to browse that day's meals.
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
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [ratingRefreshKey, setRatingRefreshKey] = useState<number>(0);

  useEffect(() => {
    if (initialSelectedDate && availableDates.includes(initialSelectedDate)) {
      setSelectedDate(initialSelectedDate);
    } else if (!availableDates.includes(selectedDate)) {
      const next = availableDates.includes(todayStr)
        ? todayStr
        : availableDates[0] || todayStr;
      setSelectedDate(next);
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
    <div className="space-y-4 pb-tab-bar">
      {/* Large iOS Page Title + Search Trigger */}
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

      {/* Selected Day's Meals */}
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
