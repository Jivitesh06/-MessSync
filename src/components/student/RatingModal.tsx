import React, { useState, useEffect, useRef } from 'react';
import { MealOccurrence } from '@/types/menu';
import {
  FeedbackTag,
  POSITIVE_FEEDBACK_TAGS,
  NEGATIVE_FEEDBACK_TAGS,
  RatingRecord,
} from '@/types/rating';
import { ratingService, getFriendlyRatingError } from '@/services/ratingService';
import { Star, X, Check, WifiOff, AlertCircle, Clock, Loader2 } from 'lucide-react';
import { formatFriendlyDate, formatTime12h, isMealEligibleToRate } from '@/utils/dateUtils';

interface RatingModalProps {
  meal: MealOccurrence | null;
  isOpen: boolean;
  onClose: () => void;
  onRatingSubmitted?: (mealId: string) => void;
}

const STAR_LABELS: Record<number, string> = {
  5: 'Exceptional! Loved it',
  4: 'Great and tasty',
  3: 'Average mess meal',
  2: 'Below expectations',
  1: 'Very poor quality',
};

export const RatingModal: React.FC<RatingModalProps> = ({
  meal,
  isOpen,
  onClose,
  onRatingSubmitted,
}) => {
  const [stars, setStars] = useState<number>(5);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<FeedbackTag[]>([]);
  const [comment, setComment] = useState<string>('');
  const [isLoadingExisting, setIsLoadingExisting] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [existingRating, setExistingRating] = useState<RatingRecord | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submitLockRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen || !meal) return;

    let cancelled = false;
    setSuccessMessage(null);
    setErrorMessage(null);
    setIsSubmitting(false);
    submitLockRef.current = false;

    const eligibility = isMealEligibleToRate(meal);
    if (!eligibility.eligible) {
      setExistingRating(null);
      setIsLoadingExisting(false);
      return;
    }

    setIsLoadingExisting(true);
    ratingService
      .getMyExistingRating(meal.id)
      .then((rec) => {
        if (cancelled) return;
        if (rec) {
          setExistingRating(rec);
          setStars(rec.rating);
          setSelectedTags(rec.tags || []);
          setComment(rec.comment || '');
        } else {
          setExistingRating(null);
          setStars(5);
          setSelectedTags([]);
          setComment('');
        }
      })
      .catch((err) => {
        console.warn('[RatingModal] Failed to restore existing rating:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingExisting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, meal]);

  if (!isOpen || !meal) return null;

  const eligibility = isMealEligibleToRate(meal);
  const activeTags = stars >= 4 ? POSITIVE_FEEDBACK_TAGS : NEGATIVE_FEEDBACK_TAGS;
  const activeTagIds = new Set(activeTags.map((t) => t.id));
  const otherSelectedTags = (
    stars >= 4 ? NEGATIVE_FEEDBACK_TAGS : POSITIVE_FEEDBACK_TAGS
  ).filter((t) => selectedTags.includes(t.id) && !activeTagIds.has(t.id));

  const toggleTag = (tag: FeedbackTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eligibility.eligible) {
      setErrorMessage('Rating opens when the meal starts.');
      return;
    }
    if (submitLockRef.current || isSubmitting) return;

    submitLockRef.current = true;
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await ratingService.submitRating({
        mealId: meal.id,
        date: meal.date,
        slotId: meal.slotId,
        mealName: meal.name,
        rating: stars,
        tags: selectedTags,
        comment,
      });

      if (res.isOfflinePending) {
        setSuccessMessage(
          'Saved as pending offline. It will not count in the public average until confirmed when you reconnect.'
        );
      } else if (res.isEdit) {
        setSuccessMessage('Your rating was updated! Thanks for keeping the feedback accurate.');
      } else {
        setSuccessMessage('Thank you! Your confirmed rating is now live.');
      }

      onRatingSubmitted?.(meal.id);

      setTimeout(() => {
        submitLockRef.current = false;
        setIsSubmitting(false);
        onClose();
      }, 1300);
    } catch (err: any) {
      console.error('[RatingModal] Submit failed:', err);
      setErrorMessage(getFriendlyRatingError(err));
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const activeStarValue = hoverStars || stars;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-xl border border-slate-200/90 dark:border-slate-700/80 overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle for mobile bottom sheet feel */}
        <div className="sm:hidden flex justify-center pt-2 pb-0.5">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-4 py-3 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-chitkara uppercase tracking-wider block truncate">
              {formatFriendlyDate(meal.date)} • {meal.name}
            </span>
            <h3
              id="rating-modal-title"
              className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight"
            >
              {existingRating ? 'Update Your Rating' : 'Rate Meal'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rating modal"
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain space-y-4">
          {!eligibility.eligible ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Rating opens when the meal starts.
                </h4>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  {meal.name} is scheduled for {formatFriendlyDate(meal.date)} at{' '}
                  {formatTime12h(meal.startTime)} – {formatTime12h(meal.endTime)} (IST).
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold active-press"
                >
                  Got It
                </button>
              </div>
            </div>
          ) : successMessage ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 stroke-[3]" />
              </div>
              <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                {isOffline ? 'Saved Offline' : 'Rating Confirmed!'}
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xs mx-auto">
                {successMessage}
              </p>
            </div>
          ) : isLoadingExisting ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-chitkara" />
              <p className="text-xs font-medium">Checking your previous rating...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {errorMessage && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200">
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Edit notice */}
              {existingRating && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-xs text-amber-900 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">You already rated this meal.</span> Saving will
                    update your existing rating without increasing the rating count.
                  </div>
                </div>
              )}

              {/* Star Selector */}
              <div className="text-center py-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Tap to rate (1 to 5 stars)
                </p>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((val) => {
                    const isFilled = activeStarValue >= val;
                    return (
                      <button
                        type="button"
                        key={val}
                        onClick={() => setStars(val)}
                        onMouseEnter={() => setHoverStars(val)}
                        onMouseLeave={() => setHoverStars(0)}
                        aria-label={`Rate ${val} star${val > 1 ? 's' : ''}`}
                        className="p-1.5 rounded-xl hover:scale-110 transition-transform active-press focus:outline-hidden focus-visible:ring-2 focus-visible:ring-chitkara"
                      >
                        <Star
                          className={`w-9 h-9 sm:w-10 sm:h-10 transition-colors ${
                            isFilled
                              ? 'fill-amber-400 text-amber-400 drop-shadow-xs'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200 mt-1.5">
                  {STAR_LABELS[activeStarValue] || ''}
                </p>
              </div>

              {/* Sentiment-Aware Feedback Tags */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {stars >= 4 ? 'What did you like? (Optional)' : 'What went wrong? (Optional)'}
                  </label>
                  <span className="text-[10px] font-medium text-slate-400">
                    {stars >= 4 ? 'Positive tags' : 'Issue tags'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeTags.map((tag) => {
                    const isSelected = selectedTags.includes(tag.id);
                    return (
                      <button
                        type="button"
                        key={tag.id}
                        onClick={() => toggleTag(tag.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all active-press ${
                          isSelected
                            ? stars >= 4
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-400 dark:border-emerald-700 shadow-2xs'
                              : 'bg-red-50 dark:bg-red-950/60 text-chitkara dark:text-red-300 border-chitkara dark:border-red-700 shadow-2xs'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                  {otherSelectedTags.map((tag) => (
                    <button
                      type="button"
                      key={tag.id}
                      onClick={() => toggleTag(tag.id)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold border bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 transition-all active-press"
                      title="Tap to remove tag"
                    >
                      {tag.label} ×
                    </button>
                  ))}
                </div>
              </div>

              {/* Short Review */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="rating-comment"
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Short Review (Optional)
                  </label>
                  <span className="text-[11px] text-slate-400">{comment.length}/300</span>
                </div>
                <textarea
                  id="rating-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value.slice(0, 300))}
                  placeholder={
                    stars >= 4
                      ? 'Share what tasted great today...'
                      : 'Tell the mess team what can be improved...'
                  }
                  rows={3}
                  className="w-full text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:border-chitkara focus:ring-1 focus:ring-chitkara focus:outline-hidden resize-none"
                />
              </div>

              {/* Offline note */}
              {isOffline && (
                <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>
                    You&apos;re offline. Rating will stay pending on this device and sync once
                    reconnected.
                  </span>
                </div>
              )}

              {/* Submit Button */}
              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-xl font-bold text-sm text-white bg-chitkara hover:bg-chitkara-dark shadow-xs transition-colors active-press flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{existingRating ? 'Updating...' : 'Submitting...'}</span>
                    </>
                  ) : (
                    <>
                      <Star className="w-4 h-4 fill-white" />
                      <span>{existingRating ? 'Update Rating' : 'Submit Rating'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
