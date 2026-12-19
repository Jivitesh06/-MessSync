import React, { useState } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { MealSection } from '@/components/student/MealSection';
import { RatingModal } from '@/components/student/RatingModal';
import { useMealSchedule } from '@/hooks/useMealSchedule';
import { formatFriendlyDate } from '@/utils/dateUtils';

interface HomePageProps {
  weekMenu: WeekMenu;
  tomorrowMealsOverride?: MealOccurrence[];
  liveAggregates: Record<string, RatingAggregate>;
}

/**
 * Simplified Today landing screen:
 * 1. Primary current or next upcoming meal (with FoodGrid tiles).
 * 2. Remaining upcoming meals in chronological order (no completed meals, no duplicates).
 */
export const HomePage: React.FC<HomePageProps> = ({
  weekMenu,
  tomorrowMealsOverride,
  liveAggregates,
}) => {
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [ratingRefreshKey, setRatingRefreshKey] = useState<number>(0);

  const { now, todayStr, primaryMeal, isTomorrow, upcomingMeals } = useMealSchedule(
    weekMenu,
    tomorrowMealsOverride
  );

  if (!primaryMeal) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No menu published yet.
        </p>
      </div>
    );
  }

  const primaryDateLabel = isTomorrow
    ? `Tomorrow · ${formatFriendlyDate(primaryMeal.date)}`
    : formatFriendlyDate(primaryMeal.date);

  return (
    <div className="space-y-6 pb-24">
      {/* Primary current or upcoming meal */}
      <section aria-label="Current meal">
        <MealSection
          meal={primaryMeal}
          now={now}
          liveAggregate={liveAggregates[primaryMeal.id]}
          onRateClick={(meal) => setSelectedMealForRating(meal)}
          variant="primary"
          showDate
          dateLabel={primaryDateLabel}
          ratingRefreshKey={ratingRefreshKey}
        />
      </section>

      {/* Remaining upcoming meals in chronological order */}
      {upcomingMeals.length > 0 && (
        <section aria-label="Upcoming meals" className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 px-1">
            {upcomingMeals[0].date !== todayStr ? 'Tomorrow' : 'Later today'}
          </h3>

          <div className="space-y-3">
            {upcomingMeals.map((meal) => {
              const rollsIntoTomorrow = meal.date !== todayStr;
              return (
                <MealSection
                  key={meal.id}
                  meal={meal}
                  now={now}
                  liveAggregate={liveAggregates[meal.id]}
                  onRateClick={(m) => setSelectedMealForRating(m)}
                  variant="upcoming"
                  showDate={rollsIntoTomorrow}
                  dateLabel={
                    rollsIntoTomorrow
                      ? `Tomorrow · ${formatFriendlyDate(meal.date)}`
                      : undefined
                  }
                  ratingRefreshKey={ratingRefreshKey}
                />
              );
            })}
          </div>
        </section>
      )}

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
