import React, { useState, useEffect, useRef } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { DaySelector } from '@/components/student/DaySelector';
import { MealSection } from '@/components/student/MealSection';
import { MessGuidelinesCard } from '@/components/student/MessGuidelinesCard';
import { RatingModal } from '@/components/student/RatingModal';
import { DietaryMark } from '@/components/common/DietaryMark';
import { useISTClock } from '@/hooks/useMealSchedule';
import { mealTimingService } from '@/services/mealTimingService';
import { resolveScheduleForDate } from '@/config/mealTimings';
import { formatFriendlyDate, formatISODate, getWeekBoundaries } from '@/utils/dateUtils';
import { Search, Info } from 'lucide-react';

export interface SearchScrollTarget {
  slotId: string;
  dishId: string;
  nonce: number;
}

interface MenuPageProps {
  weekMenu: WeekMenu;
  initialSelectedDate?: string;
  scrollTarget?: SearchScrollTarget | null;
  onScrollTargetConsumed?: () => void;
  liveAggregates: Record<string, RatingAggregate>;
  onOpenSearch: () => void;
  onNavigateWeek: (offsetDays: number) => void;
  onJumpToToday?: () => void;
  onShowToast?: (message: string) => void;
}

export const MenuPage: React.FC<MenuPageProps> = ({
  weekMenu,
  initialSelectedDate,
  scrollTarget,
  onScrollTargetConsumed,
  liveAggregates,
  onOpenSearch,
  onNavigateWeek,
  onJumpToToday,
  onShowToast,
}) => {
  const now = useISTClock();
  const todayStr = formatISODate(now);
  const currentWeekMonday = getWeekBoundaries(todayStr).monday;
  const maxAllowedMonday = (() => {
    const d = new Date(currentWeekMonday + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + 7);
    return d.toISOString().split('T')[0];
  })();
  const minAllowedMonday = (() => {
    const d = new Date(currentWeekMonday + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - 28);
    return d.toISOString().split('T')[0];
  })();

  const isFutureUnconfirmed =
    weekMenu.startDate > currentWeekMonday && Boolean(weekMenu.isRecurringTemplate);
  const disableNextWeek = weekMenu.startDate >= maxAllowedMonday;
  const disablePrevWeek = weekMenu.startDate <= minAllowedMonday;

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
  const [highlightedDishId, setHighlightedDishId] = useState<string | null>(null);
  const [scheduleConfig, setScheduleConfig] = useState(() =>
    mealTimingService.getCurrentSchedule()
  );

  useEffect(() => {
    return mealTimingService.subscribeToSchedule(setScheduleConfig);
  }, []);

  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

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

  // Smooth-scroll to meal section and highlight dish tile for 2s when jumping from search
  useEffect(() => {
    if (!scrollTarget) return;

    const scrollTimer = setTimeout(() => {
      const dishEl = document.querySelector(`[data-dish-id="${scrollTarget.dishId}"]`);
      const sectionEl = document.getElementById(`meal-section-${scrollTarget.slotId}`);
      if (dishEl) {
        dishEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (sectionEl) {
        sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setHighlightedDishId(scrollTarget.dishId);
      onScrollTargetConsumed?.();
    }, 120);

    const clearHighlightTimer = setTimeout(() => {
      setHighlightedDishId(null);
    }, 2200);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearHighlightTimer);
    };
  }, [scrollTarget?.nonce]);

  const handleSelectDate = (date: string) => {
    if (availableDates.includes(date)) {
      setSelectedDate(date);
    } else if (date === todayStr && onJumpToToday) {
      onJumpToToday();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current) return;
    const dx = e.changedTouches[0].clientX - swipeStartRef.current.x;
    const dy = e.changedTouches[0].clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;

    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const idx = availableDates.indexOf(selectedDate);
      if (dx < 0 && idx >= 0 && idx < availableDates.length - 1) {
        setSelectedDate(availableDates[idx + 1]);
      } else if (dx > 0 && idx > 0) {
        setSelectedDate(availableDates[idx - 1]);
      }
    }
  };

  const mealsForDate = weekMenu.days[selectedDate] || [];
  const selectedSchedule = resolveScheduleForDate(selectedDate, scheduleConfig);

  return (
    <div className="space-y-4 pb-tab-bar">
      <header className="flex items-start justify-between gap-3 pt-0.5">
        <div className="space-y-1 min-w-0">
          <h1 className="text-large-title text-[var(--label)]">Menu</h1>
          <p className="text-meta text-[var(--label-secondary)] truncate">
            {formatFriendlyDate(selectedDate)} · {selectedSchedule.scheduleLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search dishes"
          className="min-w-[48px] min-h-[48px] rounded-full bg-[var(--surface)] shadow-[var(--shadow-card)] flex items-center justify-center text-[var(--label)] ios-press shrink-0"
        >
          <Search className="w-5 h-5" strokeWidth={1.75} />
        </button>
      </header>

      <DaySelector
        dates={availableDates}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        onPreviousWeek={() => !disablePrevWeek && onNavigateWeek(-7)}
        onNextWeek={() => !disableNextWeek && onNavigateWeek(7)}
        disablePrevWeek={disablePrevWeek}
        disableNextWeek={disableNextWeek}
        onJumpToToday={onJumpToToday}
        weekLabel={weekMenu.label}
        isUnconfirmedWeek={isFutureUnconfirmed}
      />

      {isFutureUnconfirmed && (
        <div
          role="note"
          className="flex items-center gap-2 px-3.5 py-2.5 rounded-[14px] bg-[var(--alt-bg)] border border-[var(--alt-border)] text-caption font-medium text-[var(--alt-label)]"
        >
          <Info className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Typical week — not yet confirmed for this date.</span>
        </div>
      )}

      {/* One-line Dietary Legend */}
      <div className="flex items-center gap-4 px-1 text-caption text-[var(--label-secondary)]">
        <DietaryMark kind="veg" size="sm" showText />
        <DietaryMark kind="egg" size="sm" showText />
        <DietaryMark kind="nonveg" size="sm" showText />
      </div>

      <div
        key={selectedDate}
        className="space-y-3.5 ios-fade-in"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {mealsForDate.length === 0 ? (
          <div className="bg-[var(--surface)] rounded-[20px] p-8 text-center shadow-[var(--shadow-card)]">
            <p className="text-body text-[var(--label-secondary)]">
              No menu published for this date.
            </p>
          </div>
        ) : (
          mealsForDate.map((meal) => (
            <MealSection
              key={meal.id}
              meal={meal}
              now={now}
              liveAggregate={liveAggregates[meal.id]}
              onRateClick={(m, triggerEl) => {
                returnFocusRef.current = triggerEl || null;
                setSelectedMealForRating(m);
              }}
              variant="standard"
              scopeLabel={selectedDate === todayStr ? 'Today' : formatFriendlyDate(selectedDate)}
              ratingRefreshKey={ratingRefreshKey}
              highlightedDishId={highlightedDishId}
            />
          ))
        )}
      </div>

      <MessGuidelinesCard guidelines={weekMenu.guidelines} />

      <RatingModal
        meal={selectedMealForRating}
        isOpen={Boolean(selectedMealForRating)}
        onClose={() => setSelectedMealForRating(null)}
        returnFocusRef={returnFocusRef}
        onRatingSubmitted={(_mealId, isOfflinePending) => {
          setRatingRefreshKey((k) => k + 1);
          onShowToast?.(isOfflinePending ? 'Saved offline' : 'Rating saved');
        }}
      />
    </div>
  );
};
