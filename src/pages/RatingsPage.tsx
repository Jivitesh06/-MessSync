import React, { useState, useEffect, useCallback } from 'react';
import { WeekMenu, MealOccurrence } from '@/types/menu';
import { RatingAggregate, HistoricalMealStats } from '@/types/rating';
import { ratingService } from '@/services/ratingService';
import { Star, Award, History, Clock } from 'lucide-react';
import { RatingModal } from '@/components/student/RatingModal';
import { isMealEligibleToRate } from '@/utils/dateUtils';

interface RatingsPageProps {
  weekMenu: WeekMenu;
  liveAggregates: Record<string, RatingAggregate>;
}

const SLOT_ORDER: ('breakfast' | 'lunch' | 'snacks' | 'dinner')[] = [
  'breakfast',
  'lunch',
  'snacks',
  'dinner',
];

export const RatingsPage: React.FC<RatingsPageProps> = ({ weekMenu, liveAggregates }) => {
  const [selectedSlot, setSelectedSlot] = useState<string>('all');
  const [selectedMealForRating, setSelectedMealForRating] = useState<MealOccurrence | null>(null);
  const [historicalStats, setHistoricalStats] = useState<
    Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', HistoricalMealStats> | null
  >(null);
  const [loadingHistorical, setLoadingHistorical] = useState<boolean>(true);

  const loadHistoricalStats = useCallback(async () => {
    setLoadingHistorical(true);
    try {
      const stats = await ratingService.getHistoricalMealCategoryStats();
      setHistoricalStats(stats);
    } finally {
      setLoadingHistorical(false);
    }
  }, []);

  useEffect(() => {
    loadHistoricalStats();
  }, [loadHistoricalStats]);

  // Flatten all meals in this week
  const allMeals: MealOccurrence[] = [];
  Object.values(weekMenu.days).forEach((meals) => {
    meals.forEach((m) => allMeals.push(m));
  });

  // Filter
  const filteredMeals =
    selectedSlot === 'all'
      ? allMeals
      : allMeals.filter((m) => m.slotId === selectedSlot);

  // Derive strictly from live confirmed Firestore aggregates for THIS week's meal occurrences
  const ratedMeals = allMeals.filter((m) => (liveAggregates[m.id]?.count ?? 0) > 0);
  const totalRatingsWeek = ratedMeals.reduce(
    (acc, m) => acc + (liveAggregates[m.id]?.count ?? 0),
    0
  );
  const totalScoreSumWeek = ratedMeals.reduce(
    (acc, m) => acc + (liveAggregates[m.id]?.average ?? 0) * (liveAggregates[m.id]?.count ?? 0),
    0
  );
  const weekOverallAvg =
    totalRatingsWeek > 0 ? (totalScoreSumWeek / totalRatingsWeek).toFixed(2) : '—';

  const sortedByRating = [...filteredMeals]
    .filter((m) => (liveAggregates[m.id]?.count ?? 0) > 0)
    .sort((a, b) => (liveAggregates[b.id]?.average ?? 0) - (liveAggregates[a.id]?.average ?? 0));

  const topMeals = sortedByRating.slice(0, 5);

  return (
    <div className="space-y-5 pb-20">
      {/* Top Banner Stats (This Week's Live Daily Occurrences) */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-2xl p-4 sm:p-5 shadow-elevated">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-red-400 mb-1">
          <Award className="w-4 h-4" />
          <span>Chitkara Live Student Ratings</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
          Campus Mess Leaderboard
        </h2>
        <p className="text-xs text-slate-300 mt-1">
          Daily confirmed ratings for {weekMenu.label}.
        </p>

        <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-slate-700/80">
          <div className="bg-white/10 rounded-xl p-3">
            <span className="text-[11px] uppercase tracking-wider text-slate-300 block">
              Week Average
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-2xl font-black text-amber-400">{weekOverallAvg}</span>
              <span className="text-xs text-slate-300">/ 5.0</span>
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-3">
            <span className="text-[11px] uppercase tracking-wider text-slate-300 block">
              This Week
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-2xl font-black text-white">{totalRatingsWeek}</span>
              <span className="text-xs text-slate-300">
                rating{totalRatingsWeek !== 1 ? 's' : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Overall Historical Meal Ratings (Weighted across ALL individual ratings) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-chitkara" />
            <span>Overall Historical Averages</span>
          </h3>
          <span className="text-[10px] sm:text-[11px] text-slate-400">
            All-time weighted
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {SLOT_ORDER.map((slotId) => {
            const stat = historicalStats?.[slotId];
            const hasRatings = Boolean(stat && stat.count > 0);
            const labelMap = {
              breakfast: 'Breakfast',
              lunch: 'Lunch',
              snacks: 'Evening Snacks',
              dinner: 'Dinner',
            };
            return (
              <div
                key={slotId}
                className="bg-white rounded-xl p-3 sm:p-3.5 border border-slate-200/90 shadow-2xs"
              >
                <span className="text-[11px] font-bold text-slate-500 block">
                  {labelMap[slotId]}
                </span>
                {loadingHistorical && !stat ? (
                  <p className="text-xs text-slate-400 mt-1.5">Loading...</p>
                ) : hasRatings && stat ? (
                  <>
                    <div className="flex items-center gap-1 mt-1">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      <span className="text-xl font-black text-slate-900">
                        {stat.average.toFixed(1)}
                      </span>
                      <span className="text-[11px] text-slate-400">/ 5</span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {stat.count} confirmed rating{stat.count !== 1 ? 's' : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-xs font-medium text-slate-400 mt-2">No ratings yet</p>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-slate-400 px-0.5 leading-relaxed">
          Calculated across all confirmed individual student ratings for each meal category across
          every date (weighted by total votes).
        </p>
      </section>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {[
          { id: 'all', label: 'All Meals' },
          { id: 'breakfast', label: 'Breakfast' },
          { id: 'lunch', label: 'Lunch' },
          { id: 'snacks', label: 'Snacks' },
          { id: 'dinner', label: 'Dinner' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedSlot(tab.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all border ${
              selectedSlot === tab.id
                ? 'bg-chitkara text-white border-chitkara shadow-2xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Top Ranked Meals This Week */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600">
            Daily Meal Ratings This Week
          </h3>
          <span className="text-[11px] text-slate-400">Ranked live</span>
        </div>

        <div className="space-y-2.5">
          {topMeals.length === 0 ? (
            <div className="bg-white rounded-xl p-8 border border-slate-200/80 text-center space-y-2">
              <Award className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">No ratings yet</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Confirmed ratings for this week will appear here in real time as students rate meals.
              </p>
            </div>
          ) : (
            topMeals.map((meal, idx) => {
              const agg = liveAggregates[meal.id];
              const avg = agg?.average ?? 0;
              const count = agg?.count ?? 0;
              const eligibility = isMealEligibleToRate(meal);

              return (
                <div
                  key={meal.id}
                  className="bg-white rounded-xl p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                        idx === 0
                          ? 'bg-amber-100 text-amber-700 border border-amber-300'
                          : idx === 1
                          ? 'bg-slate-100 text-slate-700 border border-slate-300'
                          : idx === 2
                          ? 'bg-orange-100 text-orange-700 border-orange-300'
                          : 'bg-slate-50 text-slate-400'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 leading-tight truncate">
                        {meal.dayOfWeek} {meal.name}
                      </h4>
                      <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                        {meal.dishes.map((d) => d.name).join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-sm font-extrabold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{avg.toFixed(1)}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {count} rating{count !== 1 ? 's' : ''}
                      </span>
                    </div>

                    <button
                      onClick={() => setSelectedMealForRating(meal)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors ${
                        eligibility.eligible
                          ? 'text-chitkara bg-red-50 hover:bg-red-100'
                          : 'text-slate-500 bg-slate-100 hover:bg-slate-200'
                      }`}
                    >
                      {eligibility.eligible ? 'Rate' : <Clock className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Rating Modal */}
      <RatingModal
        meal={selectedMealForRating}
        isOpen={Boolean(selectedMealForRating)}
        onClose={() => setSelectedMealForRating(null)}
        onRatingSubmitted={() => {
          loadHistoricalStats();
        }}
      />
    </div>
  );
};
