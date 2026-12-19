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
 * Single grouped tile for "/" alternative dishes (informational only, non-selectable).
 * Visually separated from regular dishes with a subtle background tint and spans full grid width.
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
      className={`col-span-full border transition-colors min-w-0 ${
        compact ? 'p-2.5 rounded-[14px]' : 'p-3 sm:p-3.5 rounded-[16px]'
      } ${
        dish.needsReview && showReviewBadge
          ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700'
          : hasConfirmed
          ? 'bg-emerald-50/55 dark:bg-emerald-950/25 border-emerald-200/90 dark:border-emerald-800/70'
          : 'bg-amber-50/55 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/60'
      }`}
      role="group"
      aria-label={`Any one of: ${resolved.options.map((o) => o.name).join(' or ')}`}
    >
      {/* Subtle header label */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className={`text-[10px] font-bold uppercase tracking-wider leading-none ${
            hasConfirmed
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-amber-800/90 dark:text-amber-300'
          }`}
        >
          Any one
        </span>
        {hasConfirmed && (
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 leading-none">
            {isToday ? 'Confirmed today' : 'Confirmed'}
          </span>
        )}
      </div>

      {/* Options separated cleanly by OR */}
      <div className="space-y-1.5">
        {resolved.options.map((opt, idx) => {
          const isConfirmedOption = hasConfirmed && resolved.confirmedOptionId === opt.id;
          const isDimmed = hasConfirmed && !isConfirmedOption;

          return (
            <React.Fragment key={opt.id}>
              {idx > 0 && (
                <div className="flex items-center gap-2 py-0.5" aria-hidden="true">
                  <span className="flex-1 h-px bg-amber-200/80 dark:bg-amber-800/60" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800/80 dark:text-amber-300">
                    or
                  </span>
                  <span className="flex-1 h-px bg-amber-200/80 dark:bg-amber-800/60" />
                </div>
              )}

              <div
                className={`flex items-start gap-2.5 min-w-0 ${
                  isConfirmedOption
                    ? 'text-emerald-950 dark:text-emerald-100 font-semibold'
                    : isDimmed
                    ? 'opacity-50 line-through text-slate-500 dark:text-slate-400'
                    : 'text-slate-900 dark:text-slate-100 font-medium'
                }`}
              >
                <span
                  className={`${compact ? 'text-[20px]' : 'text-[24px]'} leading-none shrink-0 mt-0.5 select-none`}
                  aria-hidden="true"
                >
                  {getFoodEmoji(opt.name)}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span
                      className={`${
                        compact ? 'text-[13px]' : 'text-[14px] sm:text-[15px]'
                      } leading-snug break-words`}
                    >
                      {opt.name}
                    </span>

                    {!opt.isVegetarian && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-800 text-[10px] font-semibold text-red-700 dark:text-red-300 no-underline shrink-0"
                        title="Contains egg / non-vegetarian"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-400" />
                        Non-veg
                      </span>
                    )}

                    {isConfirmedOption && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-label="Confirmed option"
                      />
                    )}
                  </div>

                  {opt.servingCondition && (
                    <span className="text-[11px] font-medium text-chitkara dark:text-red-300 no-underline block mt-0.5">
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
        <div className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{dish.reviewNote || 'Review alternative group before publishing'}</span>
        </div>
      )}
    </div>
  );
};
