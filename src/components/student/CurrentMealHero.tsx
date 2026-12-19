import React, { useState, useEffect } from 'react';
import { MealOccurrence } from '@/types/menu';
import {
  computeMealStatus,
  formatTime12h,
  formatFriendlyDate,
  getNowInIST,
  isMealEligibleToRate,
} from '@/utils/dateUtils';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { MealDishesGrid } from './DishChip';
import { Star, Clock, ChevronRight, ArrowRight } from 'lucide-react';
import { RatingAggregate } from '@/types/rating';

interface CurrentMealHeroProps {
  meal: MealOccurrence | null;
  nextMeal?: MealOccurrence | null;
  liveAggregate?: RatingAggregate | null;
  isTomorrow?: boolean;
  onRateClick: (meal: MealOccurrence) => void;
  onViewDayMenu?: () => void;
}

function formatCompactNextDishes(meal: MealOccurrence): string {
  return meal.dishes
    .map((d) => {
      const r = resolveDishStructure(d);
      if (r.itemType === 'alternative' && r.options.length >= 2) {
        if (r.confirmedDishName) return r.confirmedDishName;
        return r.options.map((o) => o.name).join(' OR ');
      }
      return d.name;
    })
    .join(', ');
}

export const CurrentMealHero: React.FC<CurrentMealHeroProps> = ({
  meal,
  nextMeal,
  liveAggregate,
  isTomorrow = false,
  onRateClick,
  onViewDayMenu,
}) => {
  const [now, setNow] = useState<Date>(getNowInIST());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(getNowInIST());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  if (!meal) {
    return (
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs text-center">
        <p className="text-slate-500 text-sm font-medium">No meal schedule available for this time.</p>
      </div>
    );
  }

  const statusInfo = computeMealStatus(meal, now);
  const eligibility = isMealEligibleToRate(meal, now);
  const ratingAvg = liveAggregate ? liveAggregate.average : 0;
  const ratingCount = liveAggregate ? liveAggregate.count : 0;

  return (
    <div className="relative overflow-hidden bg-white rounded-2xl border border-slate-200/90 shadow-elevated transition-all">
      {/* Slim Top Brand Accent Bar */}
      <div className="h-1 w-full bg-gradient-to-r from-chitkara via-red-500 to-amber-500" />

      <div className="p-3 sm:p-4">
        {/* Row 1: Date/time + Status badge */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 min-w-0">
            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">
              {isTomorrow ? 'Tomorrow' : formatFriendlyDate(meal.date)} •{' '}
              {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${statusInfo.badgeColor}`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                statusInfo.status === 'serving_now'
                  ? 'bg-emerald-500 animate-ping'
                  : statusInfo.status === 'coming_up'
                  ? 'bg-amber-500'
                  : 'bg-slate-400'
              }`}
            />
            {statusInfo.badgeText}
          </span>
        </div>

        {/* Row 2: Meal name + inline rating + countdown */}
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight leading-tight">
              {meal.name}
            </h2>
            {ratingCount > 0 ? (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-amber-800 text-[11px] font-bold">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                {ratingAvg.toFixed(1)}
                <span className="font-normal text-amber-700/80 ml-0.5">({ratingCount})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                <Star className="w-3 h-3 text-slate-300" />
                No ratings yet
              </span>
            )}
          </div>

          {statusInfo.countdownText && (
            <span className="text-[11px] font-bold text-chitkara bg-red-50 px-2 py-0.5 rounded-md border border-red-100 shrink-0">
              {statusInfo.countdownText}
            </span>
          )}
        </div>

        {/* Row 3: Tight Dishes Grid (all 7 Sat Dinner dishes fit in 2 neat rows on 390px!) */}
        <div className="mb-2.5">
          <MealDishesGrid dishes={meal.dishes} isToday={statusInfo.isToday} tight />
        </div>

        {/* Row 4: Slim Action Bar */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
          {eligibility.eligible ? (
            <button
              onClick={() => onRateClick(meal)}
              className="flex-1 flex items-center justify-center gap-1.5 bg-chitkara text-white hover:bg-chitkara-dark px-3 py-1.5 rounded-xl font-bold text-xs shadow-2xs transition-colors active-press"
            >
              <Star className="w-3.5 h-3.5 fill-white/80" />
              <span>Rate This Meal</span>
            </button>
          ) : (
            <button
              onClick={() => onRateClick(meal)}
              className="flex-1 flex items-center justify-center gap-1.5 bg-slate-100 text-slate-600 hover:bg-slate-200/80 border border-slate-200 px-3 py-1.5 rounded-xl font-semibold text-xs transition-colors"
            >
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">Rating opens when the meal starts.</span>
            </button>
          )}

          {onViewDayMenu && (
            <button
              onClick={onViewDayMenu}
              className="flex items-center justify-center gap-0.5 px-2.5 py-1.5 rounded-xl font-semibold text-xs text-slate-700 hover:text-slate-900 bg-slate-100/80 hover:bg-slate-200/70 transition-colors active-press shrink-0"
            >
              <span>Full Day</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Ultra-compact Next Meal Peek Strip (shows next meal + any OR alternatives in 1 slim line!) */}
      {nextMeal && (
        <div className="px-3 py-1.5 bg-slate-50/90 border-t border-slate-100 flex items-center gap-1.5 text-[11px] min-w-0">
          <span className="inline-flex items-center gap-0.5 font-bold text-slate-700 shrink-0">
            <ArrowRight className="w-3 h-3 text-chitkara" />
            Next:
          </span>
          <span className="font-semibold text-slate-800 shrink-0">
            {nextMeal.date !== meal.date ? `${nextMeal.dayOfWeek.slice(0, 3)} ` : ''}
            {nextMeal.name}
          </span>
          <span className="text-slate-400 shrink-0">
            ({formatTime12h(nextMeal.startTime)})
          </span>
          <span className="text-slate-500 truncate min-w-0">
            {formatCompactNextDishes(nextMeal)}
          </span>
        </div>
      )}
    </div>
  );
};
