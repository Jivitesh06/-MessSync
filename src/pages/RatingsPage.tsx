import React, { useState, useEffect, useCallback } from 'react';
import { HistoricalMealStats, RatingRecord, FEEDBACK_TAG_LABELS } from '@/types/rating';
import { ratingService } from '@/services/ratingService';
import { formatFriendlyDate, formatRatingDate } from '@/utils/dateUtils';
import { Star } from 'lucide-react';

const SLOT_ORDER: Array<'breakfast' | 'lunch' | 'snacks' | 'dinner'> = [
  'breakfast',
  'lunch',
  'snacks',
  'dinner',
];

const SLOT_LABELS: Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Evening Snacks',
  dinner: 'Dinner',
};

/**
 * Simplified Ratings page:
 * - Weighted overall mess rating across all genuine individual ratings.
 * - Individual weighted averages for Breakfast, Lunch, Evening Snacks, Dinner.
 * - Recent genuine student feedback.
 * No leaderboard, rankings, charts, filter pills, or analytics clutter.
 */
export const RatingsPage: React.FC = () => {
  const [historicalStats, setHistoricalStats] = useState<
    Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', HistoricalMealStats> | null
  >(null);
  const [recentReviews, setRecentReviews] = useState<RatingRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stats, reviews] = await Promise.all([
        ratingService.getHistoricalMealCategoryStats(),
        ratingService.getRecentPublishedReviews(12),
      ]);
      setHistoricalStats(stats);
      setRecentReviews(reviews);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Exact weighted overall average across ALL individual ratings (never average of category averages)
  const totalCount = historicalStats
    ? SLOT_ORDER.reduce((acc, s) => acc + (historicalStats[s]?.count ?? 0), 0)
    : 0;
  const totalSum = historicalStats
    ? SLOT_ORDER.reduce((acc, s) => acc + (historicalStats[s]?.sum ?? 0), 0)
    : 0;
  const overallAvg = totalCount > 0 ? totalSum / totalCount : 0;

  const reviewsWithComments = recentReviews.filter(
    (r) => (r.comment && r.comment.trim().length > 0) || (Array.isArray(r.tags) && r.tags.length > 0)
  );

  return (
    <div className="space-y-6 pb-24">
      {/* Overall Mess Rating */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs text-center space-y-2">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Overall mess rating
        </p>

        {loading && !historicalStats ? (
          <p className="text-sm text-slate-400 py-2">Loading ratings...</p>
        ) : totalCount > 0 ? (
          <>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-4xl sm:text-5xl font-bold text-slate-900 dark:text-white tracking-tight">
                {overallAvg.toFixed(1)}
              </span>
              <span className="text-base text-slate-400 font-medium">/ 5</span>
            </div>

            <div className="flex items-center justify-center gap-1" aria-label={`${overallAvg.toFixed(1)} out of 5 stars`}>
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className={`w-4 h-4 ${
                    overallAvg >= i - 0.25
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-200 dark:text-slate-700'
                  }`}
                />
              ))}
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5">
              {totalCount} review{totalCount !== 1 ? 's' : ''}
            </p>
          </>
        ) : (
          <p className="text-sm font-medium text-slate-400 dark:text-slate-500 py-2">
            No ratings yet
          </p>
        )}
      </section>

      {/* Meal Category Averages */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 px-1">
          By meal
        </h2>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {SLOT_ORDER.map((slotId) => {
            const stat = historicalStats?.[slotId];
            const hasRatings = Boolean(stat && stat.count > 0);

            return (
              <div
                key={slotId}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <span className="text-[15px] font-medium text-slate-900 dark:text-slate-100">
                  {SLOT_LABELS[slotId]}
                </span>

                {hasRatings && stat ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-slate-900 dark:text-white">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {stat.average.toFixed(1)}
                    </span>
                    <span className="text-xs text-slate-400 min-w-[2.5rem] text-right">
                      ({stat.count})
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 dark:text-slate-500">
                    No ratings yet
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Student Feedback */}
      {reviewsWithComments.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold text-slate-500 dark:text-slate-400 px-1">
            Recent feedback
          </h2>

          <div className="space-y-2.5">
            {reviewsWithComments.slice(0, 8).map((r) => {
              const slotName =
                SLOT_LABELS[r.slotId as keyof typeof SLOT_LABELS] || r.slotId;
              return (
                <article
                  key={r.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/75 dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="flex items-center gap-0.5 shrink-0">
                        {Array.from({ length: r.rating }).map((_, i) => (
                          <Star
                            key={i}
                            className="w-3.5 h-3.5 fill-amber-400 text-amber-400"
                          />
                        ))}
                      </div>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                        {slotName}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRatingDate(r.createdAt) || formatFriendlyDate(r.date)}
                    </span>
                  </div>

                  {r.comment && (
                    <p className="text-[14px] text-slate-800 dark:text-slate-200 leading-relaxed">
                      {r.comment}
                    </p>
                  )}

                  {Array.isArray(r.tags) && r.tags.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {r.tags.map((t) => FEEDBACK_TAG_LABELS[t] || t).join(' · ')}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
