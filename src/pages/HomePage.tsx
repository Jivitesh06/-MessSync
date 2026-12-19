import React, { useState, useEffect } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate } from '@/types/rating';
import { CurrentMealHero } from '@/components/student/CurrentMealHero';
import { MealCard } from '@/components/student/MealCard';
import { InstallPrompt } from '@/components/common/InstallPrompt';
import { RatingModal } from '@/components/student/RatingModal';
import {
  computeMealStatus,
  getSmartCurrentMeal,
  getTodayIST,
  formatFriendlyDate,
  formatTime12h,
  getNowInIST,
} from '@/utils/dateUtils';
import { CalendarDays } from 'lucide-react';
import { mealTimingService } from '@/services/mealTimingService';

interface HomePageProps {
  weekMenu: WeekMenu;
  tomorrowMealsOverride?: MealOccurrence[];
  liveAggregates: Record<string, RatingAggregate>;
  onNavigateToTab: (tab: any) => void;
  onOpenSearch: () => void;
}

const SHORT_SLOT_LABELS: Record<string, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Snacks',
  dinner: 'Dinner',
};

export const HomePage: React.FC<HomePageProps> = ({
  weekMenu,
  tomorrowMealsOverride,
  liveAggregates,
  onNavigateToTab,
}) => {
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [now, setNow] = useState<Date>(getNowInIST());
  const timings = mealTimingService.getCurrentTimings();

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(getNowInIST());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const todayStr = getTodayIST();
  const todayMeals = weekMenu.days[todayStr] || Object.values(weekMenu.days)[0] || [];

  const allDates = Object.keys(weekMenu.days).sort();
  const todayIndex = allDates.indexOf(todayStr);
  const tomorrowStr =
    todayIndex !== -1 && todayIndex + 1 < allDates.length ? allDates[todayIndex + 1] : undefined;
  const tomorrowMeals = tomorrowStr ? weekMenu.days[tomorrowStr] : tomorrowMealsOverride;

  const { meal: smartMeal, isTomorrow } = getSmartCurrentMeal(todayMeals, tomorrowMeals, now);

  // Compute the meal immediately following smartMeal for the compact 1-line "Next:" peek strip
  let nextMeal: MealOccurrence | null = null;
  if (smartMeal) {
    const pool = isTomorrow ? (tomorrowMeals || []) : todayMeals;
    const idx = pool.findIndex((m) => m.slotId === smartMeal.slotId);
    if (idx !== -1 && idx + 1 < pool.length) {
      nextMeal = pool[idx + 1];
    } else if (!isTomorrow && tomorrowMeals && tomorrowMeals.length > 0) {
      nextMeal = tomorrowMeals[0];
    }
  }

  const scrollToMeal = (slotId: string) => {
    const el = document.getElementById(`meal-card-${slotId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-3.5 sm:space-y-5 pb-20">
      {/* Prominent Smart Current/Upcoming Meal Hero */}
      <section>
        <div className="flex items-center justify-between mb-1.5 px-0.5">
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-chitkara opacity-60" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-chitkara" />
            </span>
            <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {isTomorrow ? "Tomorrow's Highlight" : 'Right Now on Campus'}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-chitkara">
            {isTomorrow
              ? `Starts ${formatTime12h(smartMeal?.startTime || timings.breakfast.startTime)}`
              : 'Live Status'}
          </span>
        </div>

        <CurrentMealHero
          meal={smartMeal}
          nextMeal={nextMeal}
          liveAggregate={smartMeal ? liveAggregates[smartMeal.id] : null}
          isTomorrow={isTomorrow}
          onRateClick={(meal) => setSelectedMealForRating(meal)}
          onViewDayMenu={() => {
            const el = document.getElementById('full-day-schedule');
            el?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
      </section>

      {/* Today at a Glance: All 4 meals visible above the fold on mobile */}
      {todayMeals.length > 0 && (
        <section aria-label="Today's meals at a glance">
          <div className="grid grid-cols-4 gap-1.5">
            {todayMeals.map((meal) => {
              const st = computeMealStatus(meal, now);
              const isHighlighted = !isTomorrow && smartMeal?.slotId === meal.slotId;
              const shortStart = formatTime12h(meal.startTime).replace(':00 ', ' ').replace(' AM', 'a').replace(' PM', 'p');
              const dotClass =
                st.status === 'serving_now'
                  ? 'bg-emerald-500'
                  : st.status === 'coming_up'
                  ? 'bg-amber-500'
                  : 'bg-slate-300';
              const shortStatus =
                st.status === 'serving_now' ? 'Live' : st.status === 'coming_up' ? 'Next' : 'Done';

              return (
                <button
                  key={meal.id}
                  type="button"
                  onClick={() => scrollToMeal(meal.slotId)}
                  className={`rounded-xl px-1 py-1.5 border text-center transition-all active-press ${
                    isHighlighted
                      ? 'bg-red-50/70 border-chitkara/40 shadow-2xs'
                      : 'bg-white border-slate-200/90 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                    <span className={`text-[10px] font-bold uppercase tracking-wide ${
                      st.status === 'serving_now'
                        ? 'text-emerald-700'
                        : st.status === 'coming_up'
                        ? 'text-amber-700'
                        : 'text-slate-400'
                    }`}>
                      {shortStatus}
                    </span>
                  </div>
                  <p className={`text-[11px] font-bold leading-tight truncate ${
                    isHighlighted ? 'text-chitkara' : 'text-slate-800'
                  }`}>
                    {SHORT_SLOT_LABELS[meal.slotId] || meal.name}
                  </p>
                  <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                    {shortStart}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Install PWA Prompt */}
      <InstallPrompt />

      {/* Today's Complete 4-Meal Schedule */}
      <section id="full-day-schedule" className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
              Today&apos;s Complete Menu
            </h3>
            <p className="text-[11px] text-slate-500">
              {formatFriendlyDate(todayStr)} • Chitkara University Mess
            </p>
          </div>
          <button
            onClick={() => onNavigateToTab('menu')}
            className="text-xs font-bold text-chitkara hover:text-chitkara-dark flex items-center gap-1 hover:underline"
          >
            <span>Full Week</span>
            <CalendarDays className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {todayMeals.map((meal) => (
            <MealCard
              key={meal.id}
              meal={meal}
              liveAggregate={liveAggregates[meal.id]}
              onRateClick={(m) => setSelectedMealForRating(m)}
            />
          ))}
        </div>
      </section>

      {/* Rating Modal */}
      <RatingModal
        meal={selectedMealForRating}
        isOpen={Boolean(selectedMealForRating)}
        onClose={() => setSelectedMealForRating(null)}
      />
    </div>
  );
};
