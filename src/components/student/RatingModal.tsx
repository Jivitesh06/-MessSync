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
import { X, Check, WifiOff, AlertCircle, Clock, Loader2 } from 'lucide-react';
import { formatFriendlyDate, formatTime12h, isMealEligibleToRate } from '@/utils/dateUtils';

interface RatingModalProps {
  meal: MealOccurrence | null;
  isOpen: boolean;
  onClose: () => void;
  onRatingSubmitted?: (mealId: string, isOfflinePending: boolean) => void;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

const STAR_LABELS: Record<number, string> = {
  5: 'Loved it',
  4: 'Pretty good',
  3: 'Average',
  2: 'Below average',
  1: 'Poor',
};

const STAR_PATH =
  'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

export const RatingModal: React.FC<RatingModalProps> = ({
  meal,
  isOpen,
  onClose,
  onRatingSubmitted,
  returnFocusRef,
}) => {
  // P0: Always start at 0 stars for a new rating (never pre-select 5!)
  const [stars, setStars] = useState<number>(0);
  const [hoverStars, setHoverStars] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<FeedbackTag[]>([]);
  const [comment, setComment] = useState<string>('');
  const [isLoadingExisting, setIsLoadingExisting] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [existingRating, setExistingRating] = useState<RatingRecord | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dragY, setDragY] = useState<number>(0);

  const submitLockRef = useRef<boolean>(false);
  const dragStartYRef = useRef<number | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen || !meal) return;

    let cancelled = false;
    setSuccessMessage(null);
    setErrorMessage(null);
    setIsSubmitting(false);
    setDragY(0);
    submitLockRef.current = false;

    const eligibility = isMealEligibleToRate(meal);
    if (!eligibility.eligible) {
      setExistingRating(null);
      setStars(0);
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
          setStars(0);
          setSelectedTags([]);
          setComment('');
        }
      })
      .catch((err) => {
        console.warn('[RatingModal] Failed to restore existing rating:', err);
        setStars(0);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingExisting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, meal]);

  // Body scroll lock, initial focus, Escape handling, and focus return
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab' && sheetRef.current) {
        const focusables = sheetRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      returnFocusRef?.current?.focus?.();
    };
  }, [isOpen, onClose, returnFocusRef]);

  if (!isOpen || !meal || typeof document === 'undefined') return null;

  const eligibility = isMealEligibleToRate(meal);
  const displayStars = hoverStars || stars;
  const activeTags = stars >= 4 ? POSITIVE_FEEDBACK_TAGS : stars >= 1 ? NEGATIVE_FEEDBACK_TAGS : [];
  const activeTagIds = new Set(activeTags.map((t) => t.id));
  const otherSelectedTags =
    stars >= 1
      ? (stars >= 4 ? NEGATIVE_FEEDBACK_TAGS : POSITIVE_FEEDBACK_TAGS).filter(
          (t) => selectedTags.includes(t.id) && !activeTagIds.has(t.id)
        )
      : [];

  const toggleTag = (tag: FeedbackTag) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleStarKeyDown = (e: React.KeyboardEvent, current: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      setStars(Math.min(5, (current || 0) + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      setStars(Math.max(1, (current || 2) - 1));
    }
  };

  const handleDragPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStartYRef.current = e.clientY;
    dragPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };
  const handleDragPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (dragStartYRef.current === null || e.pointerId !== dragPointerIdRef.current) return;
    const dy = e.clientY - dragStartYRef.current;
    if (dy > 0) setDragY(dy);
  };
  const handleDragPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerId !== dragPointerIdRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    const shouldClose = dragY > 80;
    dragStartYRef.current = null;
    dragPointerIdRef.current = null;
    setDragY(0);
    if (shouldClose) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eligibility.eligible) {
      setErrorMessage('Rating opens when the meal starts.');
      return;
    }
    if (stars < 1 || stars > 5) {
      setErrorMessage('Please select a star rating first.');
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

      setSuccessMessage(
        res.isOfflinePending ? 'Saved offline — will sync when online.' : 'Rating saved'
      );
      onRatingSubmitted?.(meal.id, res.isOfflinePending);

      setTimeout(() => {
        submitLockRef.current = false;
        setIsSubmitting(false);
        onClose();
      }, 950);
    } catch (err: any) {
      console.error('[RatingModal] Submit failed:', err);
      setErrorMessage(getFriendlyRatingError(err));
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const canSubmit = stars >= 1 && !isSubmitting;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/45 backdrop-blur-[2px] ios-backdrop-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
    >
      <div
        ref={sheetRef}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragY > 0 ? 'none' : 'transform 220ms var(--ease-out)',
        }}
        className="w-full max-w-lg bg-[var(--surface)] rounded-t-[24px] sm:rounded-[20px] shadow-[var(--shadow-sheet)] overflow-hidden max-h-[92dvh] flex flex-col ios-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag-to-dismiss grabber & header (touch + mouse, zero text selection) */}
        <div
          className="cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
          style={{ WebkitUserSelect: 'none' }}
          onPointerDown={handleDragPointerDown}
          onPointerMove={handleDragPointerMove}
          onPointerUp={handleDragPointerEnd}
          onPointerCancel={handleDragPointerEnd}
        >
          <div className="flex justify-center pt-3 pb-1">
            <span className="w-10 h-[5px] rounded-full bg-[var(--surface-tertiary)]" />
          </div>

          <div className="px-5 py-3 border-b border-[var(--separator)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-meta text-[var(--label-secondary)] truncate">
                {formatFriendlyDate(meal.date)} · {meal.name}
              </p>
              <h3 id="rating-modal-title" className="text-headline text-[var(--label)]">
                {existingRating ? 'Your previous rating' : 'Rate meal'}
              </h3>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close rating sheet"
              className="w-11 h-11 rounded-full bg-[var(--surface-secondary)] flex items-center justify-center text-[var(--label-secondary)] hover:text-[var(--label)] ios-press shrink-0"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain scroll-container space-y-5">
          {!eligibility.eligible ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--surface-secondary)] text-[var(--label-secondary)] flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" strokeWidth={1.75} />
              </div>
              <div className="space-y-1">
                <h4 className="text-headline text-[var(--label)]">
                  Rating opens when the meal starts.
                </h4>
                <p className="text-meta text-[var(--label-secondary)] max-w-xs mx-auto">
                  {meal.name} starts at {formatTime12h(meal.startTime)}.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 min-h-[48px] px-7 rounded-full bg-[var(--label)] text-[var(--surface)] text-meta font-semibold ios-press"
              >
                Done
              </button>
            </div>
          ) : successMessage ? (
            <div className="py-10 text-center space-y-3 ios-fade-in" role="status" aria-live="polite">
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center mx-auto"
                style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
              >
                <Check className="w-6 h-6" strokeWidth={2.5} />
              </div>
              <h4 className="text-headline text-[var(--label)]">{successMessage}</h4>
            </div>
          ) : isLoadingExisting ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-[var(--label-secondary)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--brand)]" />
              <p className="text-meta">Checking your rating…</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-[12px] text-meta"
                  style={{ backgroundColor: 'var(--error-soft)', color: 'var(--error)' }}
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} />
                  <span>{errorMessage}</span>
                </div>
              )}

              {existingRating && (
                <p className="text-meta text-[var(--label-secondary)] text-center">
                  Your saved rating is shown below. Saving updates it without adding a duplicate.
                </p>
              )}

              {/* Star radiogroup (>= 48dp touch targets, arrow-key adjustable, 0-star default) */}
              <div className="text-center py-1">
                <div
                  role="radiogroup"
                  aria-label="Star rating"
                  className="flex items-center justify-center gap-1"
                >
                  {[1, 2, 3, 4, 5].map((val) => {
                    const isFilled = displayStars >= val;
                    const isChecked = stars === val;
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isChecked}
                        aria-label={`${val} of 5 stars`}
                        key={val}
                        onClick={() => {
                          setErrorMessage(null);
                          setStars(val);
                        }}
                        onKeyDown={(e) => handleStarKeyDown(e, stars)}
                        onMouseEnter={() => setHoverStars(val)}
                        onMouseLeave={() => setHoverStars(0)}
                        className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full ios-press"
                      >
                        <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            d={STAR_PATH}
                            fill={isFilled ? '#F59E0B' : 'var(--surface-tertiary)'}
                            stroke={isFilled ? '#D97706' : 'var(--label-tertiary)'}
                            strokeWidth={isFilled ? 0.5 : 1}
                          />
                        </svg>
                      </button>
                    );
                  })}
                </div>
                <p className="text-body font-semibold text-[var(--label)] mt-2 min-h-[24px]">
                  {displayStars >= 1 ? STAR_LABELS[displayStars] : 'Tap to rate'}
                </p>
              </div>

              {/* Sentiment-aware feedback tags (shown once a star is selected) */}
              {stars >= 1 && (
                <div className="space-y-2 ios-fade-in">
                  <label className="block text-caption font-semibold text-[var(--label-secondary)]">
                    {stars >= 4 ? 'What stood out? (optional)' : 'What could be better? (optional)'}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {activeTags.map((tag) => {
                      const isSelected = selectedTags.includes(tag.id);
                      return (
                        <button
                          type="button"
                          key={tag.id}
                          aria-pressed={isSelected}
                          onClick={() => toggleTag(tag.id)}
                          className="min-h-[44px] px-3.5 rounded-full text-meta font-medium ios-press"
                          style={{
                            backgroundColor: isSelected
                              ? stars >= 4
                                ? 'var(--success-soft)'
                                : 'var(--error-soft)'
                              : 'var(--surface-secondary)',
                            color: isSelected
                              ? stars >= 4
                                ? 'var(--success)'
                                : 'var(--error)'
                              : 'var(--label)',
                          }}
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
                        className="min-h-[44px] px-3.5 rounded-full text-meta font-medium bg-[var(--alt-bg)] text-[var(--alt-label)] ios-press"
                      >
                        {tag.label} ×
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Review */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="rating-comment" className="text-caption font-semibold text-[var(--label-secondary)]">
                    Note (optional)
                  </label>
                  <span className="text-caption text-[var(--label-secondary)] tabular-nums">
                    {comment.length}/300
                  </span>
                </div>
                <textarea
                  id="rating-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value.slice(0, 300))}
                  placeholder="Share quick feedback about the meal…"
                  rows={2}
                  className="w-full text-body font-normal rounded-[14px] bg-[var(--surface-secondary)] px-3.5 py-3 text-[var(--label)] placeholder:text-[var(--label-secondary)] resize-none"
                />
              </div>

              {isOffline && (
                <div className="flex items-center gap-2 text-meta px-3 py-2.5 rounded-[12px] bg-[var(--alt-bg)] text-[var(--alt-label)]">
                  <WifiOff className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Offline — will sync when online.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full min-h-[50px] rounded-[14px] font-semibold text-body flex items-center justify-center gap-2 ios-press disabled:cursor-not-allowed"
                style={{
                  backgroundColor: canSubmit ? 'var(--brand-fill)' : 'var(--surface-tertiary)',
                  color: canSubmit ? '#FFFFFF' : 'var(--label-secondary)',
                }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving…</span>
                  </>
                ) : (
                  <span>{existingRating ? 'Update rating' : 'Submit rating'}</span>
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
