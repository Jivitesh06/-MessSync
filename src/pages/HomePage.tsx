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
 * Today screen — opens directly with the current or next upcoming meal below
 * the native iOS safe area, followed by remaining upcoming meals chronologically.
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
      <div className="py-16 text-center">
        <p className="text-[15px] text-[var(--text-secondary)]">
          No menu published yet.
        </p>
      </div>
    );
  }

  const primaryDateLabel = isTomorrow
    ? `Tomorrow · ${formatFriendlyDate(primaryMeal.date)}`
    : formatFriendlyDate(primaryMeal.date);

  return (
    <div className="space-y-6 pb-tab-bar">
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

      {upcomingMeals.length > 0 && (
        <section aria-label="Upcoming meals" className="space-y-3">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] px-1">
            {upcomingMeals[0].date !== todayStr ? 'Tomorrow' : 'Later today'}
          </h3>

          <div className="space-y-3.5">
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
