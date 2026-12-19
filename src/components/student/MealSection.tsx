import React, { useState, useEffect } from 'react';
import { MealOccurrence } from '@/types/menu';
import { RatingAggregate, RatingRecord, FEEDBACK_TAG_LABELS } from '@/types/rating';
import {
  computeMealStatus,
  formatFriendlyDate,
  formatISODate,
  formatRatingDate,
  formatTime12h,
  getNowInIST,
  isMealEligibleToRate,
} from '@/utils/dateUtils';
import { ratingService } from '@/services/ratingService';
import { FoodGrid } from './FoodGrid';
import { FractionalStars } from '@/components/common/FractionalStars';
import { ChevronDown, ChevronUp, Clock, Star } from 'lucide-react';

interface MealSectionProps {
  meal: MealOccurrence;
  now?: Date;
  liveAggregate?: RatingAggregate | null;
  onRateClick: (meal: MealOccurrence, triggerEl?: HTMLElement | null) => void;
  variant?: 'primary' | 'upcoming' | 'standard';
  showDate?: boolean;
  dateLabel?: string;
  scopeLabel?: 'Today' | 'This week' | 'All time' | string;
  ratingRefreshKey?: number;
  highlightedDishId?: string | null;
}

function formatDayShort(dateStr: string): string {
  try {
    const d = new Date(dateStr + 'T12:00:00Z');
    return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  } catch {
    return dateStr;
  }
}

function getRatingOpenLabel(meal: MealOccurrence, now: Date): string {
  const todayStr = formatISODate(now);
  const tom = new Date(todayStr + 'T12:00:00Z');
  tom.setUTCDate(tom.getUTCDate() + 1);
  const tomorrowStr = tom.toISOString().split('T')[0];

  const timeStr = formatTime12h(meal.startTime);
  if (meal.date === todayStr) {
    return `Rating opens today, ${formatDayShort(meal.date)}, ${timeStr}`;
  }
  if (meal.date === tomorrowStr) {
    return `Rating opens tomorrow, ${formatDayShort(meal.date)}, ${timeStr}`;
  }
  return `Rating opens ${formatDayShort(meal.date)}, ${timeStr}`;
}

export const MealSection: React.FC<MealSectionProps> = ({
  meal,
  now,
  liveAggregate,
  onRateClick,
  variant = 'standard',
  showDate = false,
  dateLabel,
  scopeLabel = 'Today',
  ratingRefreshKey = 0,
  highlightedDishId = null,
}) => {
  const [hasRated, setHasRated] = useState<boolean>(false);
  const [showFeedback, setShowFeedback] = useState<boolean>(false);
  const [reviews, setReviews] = useState<RatingRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState<boolean>(false);

  const effectiveNow = now || getNowInIST();
  const statusInfo = computeMealStatus(meal, effectiveNow);
  const eligibility = isMealEligibleToRate(meal, effectiveNow);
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
      id={`meal-section-${meal.slotId}`}
      className="min-w-0 bg-[var(--surface)] rounded-[20px] p-4 sm:p-5 shadow-[var(--shadow-card)] scroll-mt-6"
    >
      {/* Header */}
      <header className={`${isPrimary ? 'mb-4' : 'mb-3.5'}`}>
        {showDate && (
          <p className="text-meta text-[var(--label-secondary)] mb-1">
            {dateLabel || formatFriendlyDate(meal.date)}
          </p>
        )}

        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <h2
              className={`${
                isPrimary ? 'text-title' : 'text-headline'
              } text-[var(--label)]`}
            >
              {meal.name}
            </h2>
            <p className="text-meta text-[var(--label-secondary)] mt-1 tabular-nums">
              {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
            </p>
          </div>

          {contextualLabel && (
            <span
              className="text-caption font-semibold px-2.5 py-1 rounded-full shrink-0 mt-0.5 tabular-nums"
              style={{
                backgroundColor:
                  statusInfo.status === 'serving_now'
                    ? 'var(--success-soft)'
                    : 'var(--accent-soft)',
                color:
                  statusInfo.status === 'serving_now'
                    ? 'var(--success)'
                    : 'var(--brand)',
              }}
            >
              {contextualLabel}
            </span>
          )}
        </div>
      </header>

      {/* Consistent Icon + Dietary Mark Food Tiles */}
      <FoodGrid
        dishes={meal.dishes}
        isToday={statusInfo.isToday}
        highlightedDishId={highlightedDishId}
      />

      {/* Footer: Score + Scope + Single >= 48dp Action */}
      <footer className="mt-4 pt-3 border-t border-[var(--separator)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          {ratingCount > 0 ? (
            <button
              type="button"
              onClick={toggleFeedback}
              className="inline-flex items-center gap-2 min-h-[44px] -my-2 py-2 text-meta text-[var(--label)] ios-press"
              aria-expanded={showFeedback}
              aria-label={`Average ${ratingAvg.toFixed(1)} out of 5 from ${ratingCount} ${ratingCount === 1 ? 'rating' : 'ratings'} (${scopeLabel}). Toggle comments.`}
            >
              <FractionalStars value={ratingAvg} size={15} />
              <span className="font-semibold tabular-nums">{ratingAvg.toFixed(1)}</span>
              <span className="text-[var(--label-secondary)] tabular-nums">
                · {ratingCount} {ratingCount === 1 ? 'rating' : 'ratings'} ({scopeLabel})
              </span>
              {showFeedback ? (
                <ChevronUp className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--label-secondary)]" strokeWidth={1.75} />
              )}
            </button>
          ) : eligibility.eligible ? (
            <span className="text-meta text-[var(--label-secondary)]">
              No ratings yet
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-meta text-[var(--label-secondary)]">
              <Clock className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{getRatingOpenLabel(meal, effectiveNow)}</span>
            </span>
          )}
        </div>

        {eligibility.eligible && (
          <button
            type="button"
            onClick={(e) => onRateClick(meal, e.currentTarget)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-5 rounded-full text-meta font-semibold ios-press shrink-0"
            style={{
              backgroundColor: hasRated ? 'var(--surface-secondary)' : 'var(--brand-fill)',
              color: hasRated ? 'var(--label)' : '#FFFFFF',
            }}
          >
            <Star
              className="w-4 h-4 shrink-0"
              strokeWidth={1.8}
              fill={hasRated ? '#F59E0B' : 'none'}
              color={hasRated ? '#F59E0B' : '#FFFFFF'}
              aria-hidden="true"
            />
            <span>
              {hasRated
                ? 'Edit rating'
                : statusInfo.status === 'serving_now'
                ? `Rate meal · closes ${formatTime12h(meal.endTime)}`
                : 'Rate meal'}
            </span>
          </button>
        )}
      </footer>

      {/* Expandable Comments */}
      {showFeedback && ratingCount > 0 && (
        <div className="mt-3 pt-3 border-t border-[var(--separator)] space-y-2 ios-fade-in">
          {loadingReviews ? (
            <p className="text-meta text-[var(--label-secondary)] py-1">Loading feedback…</p>
          ) : reviews.length === 0 ? (
            <p className="text-meta text-[var(--label-secondary)] py-1">No written feedback yet.</p>
          ) : (
            reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-[14px] bg-[var(--surface-secondary)] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <FractionalStars value={r.rating} size={14} />
                  <span className="text-caption text-[var(--label-secondary)]">
                    {formatRatingDate(r.createdAt)}
                  </span>
                </div>
                {r.comment && (
                  <p className="text-meta font-normal text-[var(--label)] leading-relaxed">
                    {r.comment}
                  </p>
                )}
                {Array.isArray(r.tags) && r.tags.length > 0 && (
                  <p className="text-caption text-[var(--label-secondary)]">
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
