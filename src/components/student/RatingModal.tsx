import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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
  5: 'Loved it',
  4: 'Pretty good',
  3: 'Average',
  2: 'Below average',
  1: 'Poor',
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

  // Prevent background page scrolling while the rating sheet is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  if (!isOpen || !meal || typeof document === 'undefined') return null;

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
          'Saved offline. It will sync once you reconnect.'
        );
      } else if (res.isEdit) {
        setSuccessMessage('Your rating was updated.');
      } else {
        setSuccessMessage('Thanks for your feedback!');
      }

      onRatingSubmitted?.(meal.id);

      setTimeout(() => {
        submitLockRef.current = false;
        setIsSubmitting(false);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error('[RatingModal] Submit failed:', err);
      setErrorMessage(getFriendlyRatingError(err));
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const activeStarValue = hoverStars || stars;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[2px] ios-backdrop-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
    >
      <div
        className="w-full max-w-lg bg-[var(--surface-primary)] rounded-t-[26px] sm:rounded-[24px] shadow-[var(--shadow-ios-sheet)] overflow-hidden max-h-[90dvh] flex flex-col ios-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* iOS grabber */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="w-9 h-[5px] rounded-full bg-[var(--surface-tertiary)]" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 py-3 border-b border-[var(--separator)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--text-secondary)] truncate">
              {formatFriendlyDate(meal.date)} · {meal.name}
            </p>
            <h3
              id="rating-modal-title"
              className="text-[19px] font-bold text-[var(--text-primary)] tracking-[-0.02em]"
            >
              {existingRating ? 'Update Rating' : 'Rate Meal'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] ios-press shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain scroll-container space-y-5">
          {!eligibility.eligible ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--surface-secondary)] text-[var(--text-secondary)] flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-[17px] font-semibold text-[var(--text-primary)]">
                  Rating opens when the meal starts.
                </h4>
                <p className="text-[14px] text-[var(--text-secondary)] max-w-xs mx-auto">
                  {meal.name} starts at {formatTime12h(meal.startTime)}.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-6 py-2.5 rounded-full bg-[var(--text-primary)] text-[var(--surface-primary)] text-[14px] font-semibold ios-press"
              >
                Done
              </button>
            </div>
          ) : successMessage ? (
            <div className="py-10 text-center space-y-3 ios-fade-in">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 stroke-[2.8]" />
              </div>
              <h4 className="text-[18px] font-semibold text-[var(--text-primary)]">
                {isOffline ? 'Saved Offline' : 'Done'}
              </h4>
              <p className="text-[14px] text-[var(--text-secondary)] max-w-xs mx-auto">
                {successMessage}
              </p>
            </div>
          ) : isLoadingExisting ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-[var(--text-secondary)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
              <p className="text-[13px]">Loading your rating...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMessage && (
                <div className="flex items-start gap-2 p-3 rounded-[14px] bg-red-500/10 text-[13px] text-[var(--accent)]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {existingRating && (
                <p className="text-[12px] text-[var(--text-secondary)] text-center">
                  Editing your previous rating for this meal.
                </p>
              )}

              {/* Stars */}
              <div className="text-center py-1">
                <div className="flex items-center justify-center gap-1.5">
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
                        className="p-1.5 rounded-full transition-transform duration-150 active:scale-90 hover:scale-110 focus:outline-hidden"
                      >
                        <Star
                          className={`w-10 h-10 transition-colors duration-150 ${
                            isFilled
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[var(--surface-tertiary)] fill-[var(--surface-tertiary)]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="text-[15px] font-semibold text-[var(--text-primary)] mt-2">
                  {STAR_LABELS[activeStarValue] || ''}
                </p>
              </div>

              {/* Sentiment-Aware Tags */}
              <div className="space-y-2">
                <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                  {stars >= 4 ? 'What stood out?' : 'What could be better?'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {activeTags.map((tag) => {
                    const isSelected = selectedTags.includes(tag.id);
                    return (
                      <button
                        type="button"
                        key={tag.id}
                        onClick={() => toggleTag(tag.id)}
                        className={`px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors duration-150 ios-press ${
                          isSelected
                            ? stars >= 4
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                              : 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'bg-[var(--surface-secondary)] text-[var(--text-primary)]'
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
                      className="px-3.5 py-1.5 rounded-full text-[13px] font-medium bg-[var(--alt-bg)] text-[var(--alt-label)] ios-press"
                    >
                      {tag.label} ×
                    </button>
                  ))}
                </div>
              </div>

              {/* Optional Review */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="rating-comment"
                    className="text-[12px] font-medium text-[var(--text-secondary)]"
                  >
                    Note (optional)
                  </label>
                  <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums">
                    {comment.length}/300
                  </span>
                </div>
                <textarea
                  id="rating-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value.slice(0, 300))}
                  placeholder={
                    stars >= 4
                      ? 'Share what tasted great...'
                      : 'Tell us what can be improved...'
                  }
                  rows={3}
                  className="w-full text-[15px] rounded-[14px] bg-[var(--surface-secondary)] px-3.5 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-hidden focus:ring-2 focus:ring-[var(--accent)]/40 resize-none"
                />
              </div>

              {isOffline && (
                <div className="flex items-center gap-2 text-[12px] text-amber-800 dark:text-amber-300 bg-amber-500/10 px-3 py-2 rounded-[12px]">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>Offline — will sync when reconnected.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full h-[50px] rounded-[14px] font-semibold text-[16px] text-white bg-[var(--accent)] flex items-center justify-center gap-2 ios-press disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{existingRating ? 'Updating...' : 'Submitting...'}</span>
                  </>
                ) : (
                  <span>{existingRating ? 'Update Rating' : 'Submit Rating'}</span>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
