import React, { useState, useEffect } from 'react';
import { MealOccurrence } from '@/types/menu';
import { RatingAggregate, RatingRecord, FEEDBACK_TAG_LABELS } from '@/types/rating';
import {
  computeMealStatus,
  formatFriendlyDate,
  formatRatingDate,
  formatTime12h,
  isMealEligibleToRate,
} from '@/utils/dateUtils';
import { ratingService } from '@/services/ratingService';
import { FoodGrid } from './FoodGrid';
import { Star, ChevronDown, ChevronUp } from 'lucide-react';

interface MealSectionProps {
  meal: MealOccurrence;
  now?: Date;
  liveAggregate?: RatingAggregate | null;
  onRateClick: (meal: MealOccurrence) => void;
  variant?: 'primary' | 'upcoming' | 'standard';
  showDate?: boolean;
  dateLabel?: string;
  ratingRefreshKey?: number;
}

/**
 * Clean, reusable meal presentation powered by FoodGrid tiles.
 * - Dominant meal name & food tiles.
 * - Single contextual rating action when eligible (shows "Edit rating" if already rated).
 * - Progressive disclosure for genuine student comments.
 */
export const MealSection: React.FC<MealSectionProps> = ({
  meal,
  now,
  liveAggregate,
  onRateClick,
  variant = 'standard',
  showDate = false,
  dateLabel,
  ratingRefreshKey = 0,
}) => {
  const [hasRated, setHasRated] = useState<boolean>(false);
  const [showFeedback, setShowFeedback] = useState<boolean>(false);
  const [reviews, setReviews] = useState<RatingRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState<boolean>(false);

  const statusInfo = computeMealStatus(meal, now);
  const eligibility = isMealEligibleToRate(meal, now);
  const ratingAvg = liveAggregate?.average ?? 0;
  const ratingCount = liveAggregate?.count ?? 0;
  const isPrimary = variant === 'primary';

  // Lightweight check so already-rated meals show "Edit rating" instead of duplicate "Rate"
  useEffect(() => {
    if (!eligibility.eligible) {
      setHasRated(false);
      return;
    }
    let active = true;
    ratingService.getMyExistingRating(meal.id).then((rec) => {
      if (active) setHasRated(Boolean(rec));
    });
    return () => {
      active = false;
    };
  }, [meal.id, eligibility.eligible, ratingRefreshKey]);

  const toggleFeedback = async () => {
    if (!showFeedback) {
      setLoadingReviews(true);
      const list = await ratingService.getMealReviews(meal.id);
      setReviews(list);
      setLoadingReviews(false);
    }
    setShowFeedback((prev) => !prev);
  };

  // Single concise contextual line (no duplicate countdowns or loud badges)
  const contextualLabel =
    statusInfo.status === 'serving_now'
      ? `Serving now${statusInfo.countdownText ? ` · ${statusInfo.countdownText}` : ''}`
      : statusInfo.status === 'coming_up' && statusInfo.countdownText
      ? statusInfo.countdownText
      : null;

  return (
    <article
      className={`min-w-0 ${
        isPrimary
          ? 'bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs'
          : 'bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/75 dark:border-slate-800'
      }`}
    >
      {/* Header: optional date, meal name, serving time, subtle status */}
      <header className={`${isPrimary ? 'mb-4' : 'mb-3'} space-y-1`}>
        {showDate && (
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {dateLabel || formatFriendlyDate(meal.date)}
          </p>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              className={`${
                isPrimary ? 'text-2xl sm:text-[28px]' : 'text-lg sm:text-xl'
              } font-bold text-slate-900 dark:text-white tracking-tight leading-tight`}
            >
              {meal.name}
            </h2>
            <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
              {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
            </p>
          </div>

          {contextualLabel && (
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${
                statusInfo.status === 'serving_now'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
              }`}
            >
              {contextualLabel}
            </span>
          )}
        </div>
      </header>

      {/* Food Tiles Grid */}
      <FoodGrid dishes={meal.dishes} isToday={statusInfo.isToday} />

      {/* Minimal Footer: actual rating + single eligible action */}
      {(ratingCount > 0 || eligibility.eligible) && (
        <footer
          className={`${
            isPrimary ? 'mt-4 pt-3.5' : 'mt-3.5 pt-3'
          } border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {ratingCount > 0 ? (
              <button
                type="button"
                onClick={toggleFeedback}
                className="inline-flex items-center gap-1.5 text-sm text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white transition-colors"
                aria-expanded={showFeedback}
              >
                <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                <span className="font-semibold">{ratingAvg.toFixed(1)}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  ({ratingCount})
                </span>
                {showFeedback ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>
            ) : (
              <span className="text-xs text-slate-400 dark:text-slate-500">
                No ratings yet
              </span>
            )}
          </div>

          {eligibility.eligible && (
            <button
              type="button"
              onClick={() => onRateClick(meal)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-colors active-press shrink-0 ${
                hasRated
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  : 'bg-chitkara text-white hover:bg-chitkara-dark'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${hasRated ? 'fill-amber-400 text-amber-400' : 'fill-white/90 text-white'}`} />
              <span>{hasRated ? 'Edit rating' : 'Rate meal'}</span>
            </button>
          )}
        </footer>
      )}

      {/* Progressive Disclosure: Genuine Student Comments */}
      {showFeedback && ratingCount > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          {loadingReviews ? (
            <p className="text-xs text-slate-400 py-1">Loading feedback...</p>
          ) : reviews.length === 0 ? (
            <p className="text-xs text-slate-400 py-1">No written feedback yet.</p>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {formatRatingDate(r.createdAt)}
                  </span>
                </div>
                {r.comment && (
                  <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed">
                    {r.comment}
                  </p>
                )}
                {Array.isArray(r.tags) && r.tags.length > 0 && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {r.tags.map((t) => FEEDBACK_TAG_LABELS[t] || t).join(' · ')}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </article>
  );
};
