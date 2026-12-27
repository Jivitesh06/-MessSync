import React, { useState, useEffect, useRef } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { MealSection } from '@/components/student/MealSection';
import { RatingModal } from '@/components/student/RatingModal';
import { useMealSchedule } from '@/hooks/useMealSchedule';
import { mealTimingService } from '@/services/mealTimingService';
import { resolveScheduleForDate } from '@/config/mealTimings';
import { formatFriendlyDate } from '@/utils/dateUtils';
import { RefreshCw } from 'lucide-react';

interface HomePageProps {
  weekMenu: WeekMenu;
  tomorrowMealsOverride?: MealOccurrence[];
  liveAggregates: Record<string, RatingAggregate>;
  lastUpdatedAt?: string | null;
  onRefresh?: () => Promise<void>;
  onShowToast?: (message: string) => void;
}

function formatLongDateIST(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T12:00:00Z');
    return d.toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  } catch {
    return formatFriendlyDate(dateStr);
  }
}

/**
 * Today screen with consistent Large Title header, pull-to-refresh,
 * "Updated at" trust timestamp, dietary marks on every dish, and upcoming meals.
 */
export const HomePage: React.FC<HomePageProps> = ({
  weekMenu,
  tomorrowMealsOverride,
  liveAggregates,
  lastUpdatedAt,
  onRefresh,
  onShowToast,
}) => {
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [ratingRefreshKey, setRatingRefreshKey] = useState<number>(0);
  const [pullDist, setPullDist] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [scheduleConfig, setScheduleConfig] = useState(() =>
    mealTimingService.getCurrentSchedule()
  );
  const pullStartYRef = useRef<number | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    return mealTimingService.subscribeToSchedule(setScheduleConfig);
  }, []);

  const { now, todayStr, primaryMeal, isTomorrow, upcomingMeals } = useMealSchedule(
    weekMenu,
    tomorrowMealsOverride
  );
  const todaySchedule = resolveScheduleForDate(todayStr, scheduleConfig);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 0 && onRefresh) {
      pullStartYRef.current = e.touches[0].clientY;
    }
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (pullStartYRef.current === null || isRefreshing) return;
    const dy = e.touches[0].clientY - pullStartYRef.current;
    if (dy > 0 && window.scrollY <= 0) {
      setPullDist(Math.min(72, dy * 0.55));
    }
  };
  const handleTouchEnd = async () => {
    if (pullDist >= 50 && onRefresh && !isRefreshing) {
      setIsRefreshing(true);
      setPullDist(44);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDist(0);
      }
    } else {
      setPullDist(0);
    }
    pullStartYRef.current = null;
  };

  const openRating = (meal: MealOccurrence, triggerEl?: HTMLElement | null) => {
    returnFocusRef.current = triggerEl || null;
    setSelectedMealForRating(meal);
  };

  const formattedUpdated = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : null;

  return (
    <div
      className="space-y-5 pb-tab-bar"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull-to-refresh indicator */}
      {(pullDist > 0 || isRefreshing) && (
        <div
          className="flex items-center justify-center overflow-hidden text-meta text-[var(--label-secondary)] gap-2"
          style={{ height: `${Math.max(0, pullDist)}px` }}
          aria-live="polite"
        >
          <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          <span>{isRefreshing ? 'Updating…' : pullDist >= 50 ? 'Release to refresh' : 'Pull to refresh'}</span>
        </div>
      )}

      {/* Large Title Header — consistent across all 4 tabs */}
      <header className="space-y-1 pt-0.5">
        <h1 className="text-large-title text-[var(--label)]">Today</h1>
        <p className="text-meta text-[var(--label-secondary)]">
          {formatLongDateIST(todayStr)} · {todaySchedule.scheduleLabel}
          {formattedUpdated ? ` · Updated ${formattedUpdated}` : ''}
        </p>
      </header>

      {!primaryMeal ? (
        <div className="bg-[var(--surface)] rounded-[20px] p-8 text-center shadow-[var(--shadow-card)]">
          <p className="text-body text-[var(--label-secondary)]">No menu published yet.</p>
        </div>
      ) : (
        <>
          <section aria-label="Current meal">
            <MealSection
              meal={primaryMeal}
              now={now}
              liveAggregate={liveAggregates[primaryMeal.id]}
              onRateClick={openRating}
              variant="primary"
              showDate={isTomorrow}
              dateLabel={isTomorrow ? `Tomorrow · ${formatFriendlyDate(primaryMeal.date)}` : undefined}
              scopeLabel="Today"
              ratingRefreshKey={ratingRefreshKey}
            />
          </section>

          {upcomingMeals.length > 0 && (
            <section aria-label="Upcoming meals" className="space-y-3">
              <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] px-1">
                {upcomingMeals[0].date !== todayStr ? 'Tomorrow' : 'Later today'}
              </h2>

              <div className="space-y-3.5">
                {upcomingMeals.map((meal) => {
                  const rollsIntoTomorrow = meal.date !== todayStr;
                  return (
                    <MealSection
                      key={meal.id}
                      meal={meal}
                      now={now}
                      liveAggregate={liveAggregates[meal.id]}
                      onRateClick={openRating}
                      variant="upcoming"
                      showDate={rollsIntoTomorrow}
                      dateLabel={rollsIntoTomorrow ? `Tomorrow · ${formatFriendlyDate(meal.date)}` : undefined}
                      scopeLabel="Today"
                      ratingRefreshKey={ratingRefreshKey}
                    />
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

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
