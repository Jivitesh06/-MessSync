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
 * Apple-inspired meal section built on FoodGrid tiles.
 * Borderless elevated surface, clear typographic hierarchy, calm status text,
 * single rating action when eligible, and progressive disclosure for comments.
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

  const contextualLabel =
    statusInfo.status === 'serving_now'
      ? `Serving now${statusInfo.countdownText ? ` · ${statusInfo.countdownText}` : ''}`
      : statusInfo.status === 'coming_up' && statusInfo.countdownText
      ? statusInfo.countdownText
      : null;

  return (
    <article
      className={`min-w-0 bg-[var(--surface-primary)] shadow-[var(--shadow-card)] ${
        isPrimary ? 'rounded-[24px] p-4 sm:p-5' : 'rounded-[20px] p-4 sm:p-5'
      }`}
    >
      {/* Header */}
      <header className={`${isPrimary ? 'mb-4' : 'mb-3.5'}`}>
        {showDate && (
          <p className="text-[13px] font-medium text-[var(--text-secondary)] mb-1">
            {dateLabel || formatFriendlyDate(meal.date)}
          </p>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              className={`${
                isPrimary
                  ? 'text-[30px] sm:text-[34px] leading-[1.08]'
                  : 'text-[21px] sm:text-[23px] leading-[1.15]'
              } font-bold text-[var(--text-primary)] tracking-[-0.025em]`}
            >
              {meal.name}
            </h2>
            <p className="text-[14px] text-[var(--text-secondary)] mt-1 tabular-nums">
              {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
            </p>
          </div>

          {contextualLabel && (
            <span
              className={`text-[12px] font-semibold px-2.5 py-1 rounded-full shrink-0 mt-0.5 ${
                statusInfo.status === 'serving_now'
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
              }`}
            >
              {contextualLabel}
            </span>
          )}
        </div>
      </header>

      {/* Food Tiles Grid */}
      <FoodGrid dishes={meal.dishes} isToday={statusInfo.isToday} />

      {/* Calm Footer */}
      <footer
        className={`${
          isPrimary ? 'mt-4 pt-3.5' : 'mt-3.5 pt-3'
        } border-t border-[var(--separator)] flex items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {ratingCount > 0 ? (
            <button
              type="button"
              onClick={toggleFeedback}
              className="inline-flex items-center gap-1.5 text-[14px] text-[var(--text-primary)] ios-press"
              aria-expanded={showFeedback}
            >
              <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
              <span className="font-semibold tabular-nums">{ratingAvg.toFixed(1)}</span>
              <span className="text-[13px] text-[var(--text-secondary)] tabular-nums">
                ({ratingCount})
              </span>
              {showFeedback ? (
                <ChevronUp className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              )}
            </button>
          ) : eligibility.eligible ? (
            <span className="text-[13px] text-[var(--text-secondary)]">
              No ratings yet
            </span>
          ) : (
            <span className="text-[13px] text-[var(--text-secondary)]">
              Rating opens at {formatTime12h(meal.startTime)}
            </span>
          )}
        </div>

        {eligibility.eligible && (
          <button
            type="button"
            onClick={() => onRateClick(meal)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-semibold ios-press shrink-0 ${
              hasRated
                ? 'bg-[var(--surface-secondary)] text-[var(--text-primary)]'
                : 'bg-[var(--accent)] text-white'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${
                hasRated ? 'fill-amber-400 text-amber-400' : 'fill-white text-white'
              }`}
            />
            <span>{hasRated ? 'Edit rating' : 'Rate meal'}</span>
          </button>
        )}
      </footer>

      {/* Expandable Comments */}
      {showFeedback && ratingCount > 0 && (
        <div className="mt-3 pt-3 border-t border-[var(--separator)] space-y-2 ios-fade-in">
          {loadingReviews ? (
            <p className="text-[13px] text-[var(--text-secondary)] py-1">Loading feedback...</p>
          ) : reviews.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)] py-1">No written feedback yet.</p>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-[14px] bg-[var(--surface-secondary)] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: r.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {formatRatingDate(r.createdAt)}
                  </span>
                </div>
                {r.comment && (
                  <p className="text-[14px] text-[var(--text-primary)] leading-relaxed">
                    {r.comment}
                  </p>
                )}
                {Array.isArray(r.tags) && r.tags.length > 0 && (
                  <p className="text-[12px] text-[var(--text-secondary)]">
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
