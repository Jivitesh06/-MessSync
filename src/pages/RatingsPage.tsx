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
 * Apple-inspired Ratings screen:
 * Large title, prominent weighted overall score, clean grouped meal rows,
 * and readable recent student feedback.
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

  const totalCount = historicalStats
    ? SLOT_ORDER.reduce((acc, s) => acc + (historicalStats[s]?.count ?? 0), 0)
    : 0;
  const totalSum = historicalStats
    ? SLOT_ORDER.reduce((acc, s) => acc + (historicalStats[s]?.sum ?? 0), 0)
    : 0;
  const overallAvg = totalCount > 0 ? totalSum / totalCount : 0;

  const reviewsWithComments = recentReviews.filter(
    (r) =>
      (r.comment && r.comment.trim().length > 0) ||
      (Array.isArray(r.tags) && r.tags.length > 0)
  );

  return (
    <div className="space-y-6 pb-tab-bar">
      <h1 className="text-[32px] font-bold tracking-[-0.03em] text-[var(--text-primary)] leading-none pt-0.5">
        Ratings
      </h1>

      {/* Overall Mess Rating */}
      <section className="bg-[var(--surface-primary)] rounded-[24px] p-6 shadow-[var(--shadow-card)] text-center space-y-2">
        <p className="text-[13px] font-medium text-[var(--text-secondary)]">
          Overall mess rating
        </p>

        {loading && !historicalStats ? (
          <div className="py-4 flex justify-center">
            <div className="w-5 h-5 rounded-full border-2 border-[var(--separator)] border-t-[var(--accent)] animate-spin" />
          </div>
        ) : totalCount > 0 ? (
          <>
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-[52px] font-bold text-[var(--text-primary)] tracking-[-0.04em] leading-none tabular-nums">
                {overallAvg.toFixed(1)}
              </span>
              <span className="text-[18px] text-[var(--text-secondary)] font-medium">
                / 5
              </span>
            </div>

            <div
              className="flex items-center justify-center gap-1 pt-0.5"
              aria-label={`${overallAvg.toFixed(1)} out of 5 stars`}
            >
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className={`w-[18px] h-[18px] ${
                    overallAvg >= i - 0.25
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[var(--surface-tertiary)] fill-[var(--surface-tertiary)]'
                  }`}
                />
              ))}
            </div>

            <p className="text-[13px] text-[var(--text-secondary)] pt-0.5 tabular-nums">
              {totalCount} review{totalCount !== 1 ? 's' : ''}
            </p>
          </>
        ) : (
          <p className="text-[15px] text-[var(--text-secondary)] py-3">
            No ratings yet
          </p>
        )}
      </section>

      {/* By Meal — iOS Grouped List */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] px-1">
          By meal
        </h2>

        <div className="bg-[var(--surface-primary)] rounded-[18px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
          {SLOT_ORDER.map((slotId) => {
            const stat = historicalStats?.[slotId];
            const hasRatings = Boolean(stat && stat.count > 0);

            return (
              <div
                key={slotId}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <span className="text-[16px] font-medium text-[var(--text-primary)] tracking-[-0.01em]">
                  {SLOT_LABELS[slotId]}
                </span>

                {hasRatings && stat ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[16px] font-semibold text-[var(--text-primary)] tabular-nums">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                      {stat.average.toFixed(1)}
                    </span>
                    <span className="text-[13px] text-[var(--text-secondary)] min-w-[2.25rem] text-right tabular-nums">
                      ({stat.count})
                    </span>
                  </div>
                ) : (
                  <span className="text-[14px] text-[var(--text-secondary)]">
                    No ratings yet
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Feedback */}
      {reviewsWithComments.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--text-secondary)] px-1">
            Recent feedback
          </h2>

          <div className="space-y-2.5">
            {reviewsWithComments.slice(0, 8).map((r) => {
              const slotName =
                SLOT_LABELS[r.slotId as keyof typeof SLOT_LABELS] || r.slotId;
              return (
                <article
                  key={r.id}
                  className="bg-[var(--surface-primary)] rounded-[18px] p-4 shadow-[var(--shadow-card)] space-y-1.5"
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
                      <span className="text-[13px] font-medium text-[var(--text-secondary)] truncate">
                        {slotName}
                      </span>
                    </div>
                    <span className="text-[12px] text-[var(--text-tertiary)] shrink-0">
                      {formatRatingDate(r.createdAt) || formatFriendlyDate(r.date)}
                    </span>
                  </div>

                  {r.comment && (
                    <p className="text-[15px] text-[var(--text-primary)] leading-relaxed">
                      {r.comment}
                    </p>
                  )}

                  {Array.isArray(r.tags) && r.tags.length > 0 && (
                    <p className="text-[12px] text-[var(--text-secondary)]">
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
