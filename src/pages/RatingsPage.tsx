import React, { useState, useEffect, useCallback } from 'react';
import { HistoricalMealStats, RatingRecord, FEEDBACK_TAG_LABELS } from '@/types/rating';
import { ratingService } from '@/services/ratingService';
import { formatFriendlyDate, formatRatingDate } from '@/utils/dateUtils';
import { FractionalStars } from '@/components/common/FractionalStars';
import { RatingsSkeleton } from '@/components/common/SkeletonMealCard';
import { Star, AlertCircle, RefreshCw } from 'lucide-react';

interface RatingsPageProps {
  onRateTodaysMeal?: () => void;
}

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

export const RatingsPage: React.FC<RatingsPageProps> = ({ onRateTodaysMeal }) => {
  const [historicalStats, setHistoricalStats] = useState<
    Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', HistoricalMealStats> | null
  >(null);
  const [recentReviews, setRecentReviews] = useState<RatingRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [stats, reviews] = await Promise.all([
        ratingService.getHistoricalMealCategoryStats(),
        ratingService.getRecentPublishedReviews(15),
      ]);
      setHistoricalStats(stats);
      setRecentReviews(reviews);
    } catch (err) {
      console.warn('[RatingsPage] Load error:', err);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    return ratingService.onAnyRatingChanged(() => {
      loadData();
    });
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
      <header className="space-y-1 pt-0.5">
        <h1 className="text-large-title text-[var(--label)]">Ratings</h1>
        <p className="text-meta text-[var(--label-secondary)]">
          All-time student averages · Chitkara Mess
        </p>
      </header>

      {loading ? (
        <RatingsSkeleton />
      ) : loadError ? (
        <div
          role="alert"
          className="bg-[var(--surface)] rounded-[20px] p-8 shadow-[var(--shadow-card)] text-center space-y-3"
        >
          <AlertCircle className="w-7 h-7 mx-auto" style={{ color: 'var(--error)' }} strokeWidth={1.75} />
          <p className="text-body text-[var(--label)]">Could not load ratings right now.</p>
          <button
            type="button"
            onClick={loadData}
            className="min-h-[48px] px-5 rounded-full bg-[var(--surface-secondary)] text-meta font-semibold text-[var(--brand)] inline-flex items-center gap-2 ios-press"
          >
            <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
            <span>Retry</span>
          </button>
        </div>
      ) : totalCount === 0 ? (
        <div className="bg-[var(--surface)] rounded-[20px] p-8 shadow-[var(--shadow-card)] text-center space-y-3">
          <Star className="w-8 h-8 mx-auto text-[var(--label-secondary)]" strokeWidth={1.5} />
          <p className="text-headline text-[var(--label)]">No ratings yet</p>
          <p className="text-meta text-[var(--label-secondary)] max-w-xs mx-auto">
            Be the first student to share how today&apos;s meal tasted.
          </p>
          {onRateTodaysMeal && (
            <button
              type="button"
              onClick={onRateTodaysMeal}
              className="mt-1 min-h-[48px] px-6 rounded-full text-meta font-semibold text-white ios-press"
              style={{ backgroundColor: 'var(--brand-fill)' }}
            >
              Rate today&apos;s meal
            </button>
          )}
        </div>
      ) : (
        <>
          <section className="bg-[var(--surface)] rounded-[20px] p-6 shadow-[var(--shadow-card)] text-center space-y-3">
            <p className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)]">
              Overall · All time
            </p>

            <div className="flex items-baseline justify-center gap-1">
              <span className="text-[48px] font-extrabold text-[var(--label)] tracking-[-0.04em] leading-none tabular-nums">
                {overallAvg.toFixed(1)}
              </span>
              <span className="text-headline font-medium text-[var(--label-secondary)]">
                / 5
              </span>
            </div>

            <div className="flex justify-center">
              <FractionalStars
                value={overallAvg}
                size={22}
                ariaLabel={`Overall average ${overallAvg.toFixed(1)} out of 5 stars`}
              />
            </div>

            <p className="text-body font-semibold text-[var(--label)] tabular-nums">
              {totalCount} total {totalCount === 1 ? 'rating' : 'ratings'}
            </p>

            {onRateTodaysMeal && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onRateTodaysMeal}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-6 rounded-full text-meta font-semibold text-white ios-press"
                  style={{ backgroundColor: 'var(--brand-fill)' }}
                >
                  <Star className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                  <span>Rate today&apos;s meal</span>
                </button>
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] px-1">
              By meal · All time
            </h2>

            <div className="bg-[var(--surface)] rounded-[20px] shadow-[var(--shadow-card)] divide-y divide-[var(--separator)] overflow-hidden">
              {SLOT_ORDER.map((slotId) => {
                const stat = historicalStats?.[slotId];
                const hasRatings = Boolean(stat && stat.count > 0);

                return (
                  <div
                    key={slotId}
                    className="px-4 min-h-[56px] py-3 flex items-center justify-between gap-3"
                  >
                    <span className="text-body text-[var(--label)]">
                      {SLOT_LABELS[slotId]}
                    </span>

                    {hasRatings && stat ? (
                      <div className="flex items-center gap-2.5 shrink-0">
                        <FractionalStars value={stat.average} size={14} />
                        <span className="text-meta font-bold text-[var(--label)] tabular-nums">
                          {stat.average.toFixed(1)}
                        </span>
                        <span className="text-caption font-semibold px-2 py-0.5 rounded-full bg-[var(--surface-secondary)] text-[var(--label)] tabular-nums">
                          {stat.count} {stat.count === 1 ? 'rating' : 'ratings'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-meta text-[var(--label-secondary)]">
                        No ratings yet
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {reviewsWithComments.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-caption font-semibold uppercase tracking-[0.04em] text-[var(--label-secondary)] px-1">
                Recent feedback
              </h2>

              <div className="space-y-2.5">
                {reviewsWithComments.slice(0, 8).map((r) => {
                  const slotName =
                    SLOT_LABELS[r.slotId as keyof typeof SLOT_LABELS] || r.slotId;
                  return (
                    <article
                      key={r.id}
                      className="bg-[var(--surface)] rounded-[20px] p-4 shadow-[var(--shadow-card)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FractionalStars value={r.rating} size={14} />
                          <span className="text-meta text-[var(--label-secondary)] truncate">
                            {slotName}
                          </span>
                        </div>
                        <span className="text-caption text-[var(--label-secondary)] shrink-0">
                          {formatRatingDate(r.createdAt) || formatFriendlyDate(r.date)}
                        </span>
                      </div>

                      {r.comment && (
                        <p className="text-body font-normal text-[var(--label)] leading-relaxed">
                          {r.comment}
                        </p>
                      )}

                      {Array.isArray(r.tags) && r.tags.length > 0 && (
                        <p className="text-caption text-[var(--label-secondary)]">
                          {r.tags.map((t) => FEEDBACK_TAG_LABELS[t] || t).join(' · ')}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
