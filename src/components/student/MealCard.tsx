import React, { useState } from 'react';
import { MealOccurrence } from '@/types/menu';
import {
  computeMealStatus,
  formatTime12h,
  formatRatingDate,
  isMealEligibleToRate,
} from '@/utils/dateUtils';
import { MealDishesGrid } from './DishChip';
import { Star, Clock, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react';
import { ratingService } from '@/services/ratingService';
import { RatingAggregate, RatingRecord, FEEDBACK_TAG_LABELS } from '@/types/rating';

interface MealCardProps {
  meal: MealOccurrence;
  liveAggregate?: RatingAggregate | null;
  onRateClick: (meal: MealOccurrence) => void;
  defaultExpanded?: boolean;
}

export const MealCard: React.FC<MealCardProps> = ({
  meal,
  liveAggregate,
  onRateClick,
}) => {
  const [showReviews, setShowReviews] = useState<boolean>(false);
  const [reviews, setReviews] = useState<RatingRecord[]>([]);
  const [loadingReviews, setLoadingReviews] = useState<boolean>(false);

  const statusInfo = computeMealStatus(meal);
  const eligibility = isMealEligibleToRate(meal);
  const ratingAvg = liveAggregate ? liveAggregate.average : 0;
  const ratingCount = liveAggregate ? liveAggregate.count : 0;

  const handleToggleReviews = async () => {
    if (!showReviews) {
      setLoadingReviews(true);
      const revs = await ratingService.getMealReviews(meal.id);
      setReviews(revs);
      setLoadingReviews(false);
    }
    setShowReviews(!showReviews);
  };

  return (
    <div
      id={`meal-card-${meal.slotId}`}
      className="bg-white rounded-2xl border border-slate-200/90 shadow-subtle overflow-hidden transition-all hover:border-slate-300 scroll-mt-16"
    >
      <div className="p-3 sm:p-4">
        {/* Header: Title, Timings, Status Badge */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-tight">
                {meal.name}
              </h3>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusInfo.badgeColor}`}>
                {statusInfo.badgeText}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>
                {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)}
              </span>
            </div>
          </div>

          {/* Rating Pill / Quick Rate Button */}
          <button
            onClick={() => onRateClick(meal)}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-bold active-press transition-colors shrink-0 ${
              eligibility.eligible
                ? 'bg-amber-50 hover:bg-amber-100/80 border-amber-200/80 text-amber-900'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-500'
            }`}
            title={
              eligibility.eligible
                ? 'Click to rate this meal'
                : 'Rating opens when the meal starts.'
            }
          >
            {eligibility.eligible ? (
              <Star
                className={`w-3 h-3 ${
                  ratingCount > 0 ? 'fill-amber-400 text-amber-400' : 'text-amber-400/70'
                }`}
              />
            ) : (
              <Clock className="w-3 h-3 text-slate-400" />
            )}
            <span>{ratingCount > 0 ? ratingAvg.toFixed(1) : eligibility.eligible ? 'Rate' : 'Soon'}</span>
            {ratingCount > 0 && (
              <span className="text-[10px] text-amber-700 font-medium">
                ({ratingCount})
              </span>
            )}
          </button>
        </div>

        {/* Dishes & Alternative Groups */}
        <div className="mb-2.5">
          <MealDishesGrid dishes={meal.dishes} isToday={statusInfo.isToday} tight />
        </div>

        {/* Footer: Rating breakdown toggle & Rate action */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] sm:text-xs">
          <button
            onClick={handleToggleReviews}
            className="flex items-center gap-1 text-slate-500 hover:text-slate-800 font-medium py-0.5 transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
            <span>Feedback{ratingCount > 0 ? ` (${ratingCount})` : ''}</span>
            {showReviews ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {eligibility.eligible ? (
            <button
              onClick={() => onRateClick(meal)}
              className="font-semibold text-chitkara hover:text-chitkara-dark py-0.5 px-2 rounded-md hover:bg-red-50 transition-colors"
            >
              Rate Meal
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">
              Rating opens when the meal starts.
            </span>
          )}
        </div>

        {/* Expanded Student Feedback & Distribution */}
        {showReviews && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 text-xs space-y-2.5 bg-slate-50/70 -mx-3.5 -mb-3.5 sm:-mx-4 sm:-mb-4 p-3.5 sm:p-4">
            {liveAggregate?.tagCounts && Object.values(liveAggregate.tagCounts).some((c) => c > 0) && (
              <div>
                <p className="font-semibold text-slate-600 mb-1">Student feedback highlights:</p>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(liveAggregate.tagCounts).map(([tag, count]) => {
                    if (count <= 0) return null;
                    return (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 font-medium text-[11px]"
                      >
                        {FEEDBACK_TAG_LABELS[tag] || tag}: <strong>{count}</strong>
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="font-semibold text-slate-600 mb-1">Recent Comments:</p>
              {loadingReviews ? (
                <p className="text-slate-400">Loading student reviews...</p>
              ) : reviews.length === 0 ? (
                <p className="text-slate-400 italic">No ratings yet. Be the first to rate this meal!</p>
              ) : (
                <div className="space-y-1.5">
                  {reviews.map((r) => (
                    <div key={r.id} className="bg-white p-2.5 rounded-lg border border-slate-200/80 shadow-2xs">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-0.5 text-amber-500 font-bold">
                          {Array.from({ length: r.rating }).map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-amber-400" />
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {formatRatingDate(r.createdAt)}
                        </span>
                      </div>
                      {r.comment && <p className="text-slate-700 leading-relaxed">{r.comment}</p>}
                      {Array.isArray(r.tags) && r.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {r.tags.map((t) => (
                            <span
                              key={t}
                              className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-medium"
                            >
                              {FEEDBACK_TAG_LABELS[t] || t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
