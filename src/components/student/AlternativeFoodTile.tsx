import React from 'react';
import { Dish } from '@/types/menu';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { getFoodEmoji } from '@/utils/foodEmoji';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AlternativeFoodTileProps {
  dish: Dish;
  isToday?: boolean;
  compact?: boolean;
  showReviewBadge?: boolean;
}

/**
 * Integrated grouped tile for "/" alternative dishes (informational only, non-selectable).
 * Uses a softly differentiated neutral-warm surface so it sits naturally inside the FoodGrid.
 */
export const AlternativeFoodTile: React.FC<AlternativeFoodTileProps> = ({
  dish,
  isToday = false,
  compact = false,
  showReviewBadge = false,
}) => {
  const resolved = resolveDishStructure(dish);
  const hasConfirmed = Boolean(resolved.confirmedOptionId);

  return (
    <div
      className={`col-span-full border min-w-0 ${
        compact ? 'p-3 rounded-[14px]' : 'p-3.5 sm:p-4 rounded-[16px]'
      } ${
        hasConfirmed
          ? 'bg-emerald-500/[0.07] border-emerald-500/20'
          : 'bg-[var(--alt-bg)] border-[var(--alt-border)]'
      }`}
      role="group"
      aria-label={`Any one of: ${resolved.options.map((o) => o.name).join(' or ')}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span
          className={`text-[10.5px] font-semibold uppercase tracking-[0.06em] leading-none ${
            hasConfirmed
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-[var(--alt-label)]'
          }`}
        >
          Any one
        </span>
        {hasConfirmed && (
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 leading-none">
            {isToday ? 'Confirmed today' : 'Confirmed'}
          </span>
        )}
      </div>

      <div className="space-y-2">
        {resolved.options.map((opt, idx) => {
          const isConfirmedOption = hasConfirmed && resolved.confirmedOptionId === opt.id;
          const isDimmed = hasConfirmed && !isConfirmedOption;

          return (
            <React.Fragment key={opt.id}>
              {idx > 0 && (
                <div className="flex items-center gap-2.5" aria-hidden="true">
                  <span className="flex-1 h-px bg-[var(--alt-border)]" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--alt-label)] opacity-80">
                    or
                  </span>
                  <span className="flex-1 h-px bg-[var(--alt-border)]" />
                </div>
              )}

              <div
                className={`flex items-center gap-3 min-w-0 ${
                  isConfirmedOption
                    ? 'text-[var(--text-primary)] font-semibold'
                    : isDimmed
                    ? 'opacity-45 line-through text-[var(--text-secondary)]'
                    : 'text-[var(--text-primary)] font-medium'
                }`}
              >
                <span
                  className={`${compact ? 'text-[21px]' : 'text-[25px]'} leading-none shrink-0 select-none`}
                  aria-hidden="true"
                >
                  {getFoodEmoji(opt.name)}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span
                      className={`${
                        compact ? 'text-[13.5px]' : 'text-[15px]'
                      } tracking-[-0.01em] leading-[1.28] break-words`}
                    >
                      {opt.name}
                    </span>

                    {!opt.isVegetarian && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-500/10 text-[10px] font-semibold text-[var(--accent)] no-underline shrink-0"
                        title="Contains egg / non-vegetarian"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                        Non-veg
                      </span>
                    )}

                    {isConfirmedOption && (
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-label="Confirmed option"
                      />
                    )}
                  </div>

                  {opt.servingCondition && (
                    <span className="text-[11px] font-medium text-[var(--accent)] no-underline block mt-0.5">
                      {opt.servingCondition}
                    </span>
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {showReviewBadge && dish.needsReview && (
        <div className="mt-2.5 flex items-center gap-1 text-[11px] font-medium text-[var(--alt-label)]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{dish.reviewNote || 'Review alternative group before publishing'}</span>
        </div>
      )}
    </div>
  );
};
