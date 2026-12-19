import React from 'react';
import { Dish } from '@/types/menu';
import { getFoodEmoji } from '@/utils/foodEmoji';
import { AlertCircle } from 'lucide-react';

interface FoodTileProps {
  dish: Dish;
  compact?: boolean;
  showReviewBadge?: boolean;
  servingCondition?: string;
}

/**
 * Individual rounded rectangular food tile with a relevant emoji and full dish name.
 * Never truncates dish names and preserves non-vegetarian / egg identification.
 */
export const FoodTile: React.FC<FoodTileProps> = ({
  dish,
  compact = false,
  showReviewBadge = false,
  servingCondition,
}) => {
  const emoji = getFoodEmoji(dish.name);
  const condition = servingCondition || dish.servingCondition;

  return (
    <div
      className={`flex flex-col justify-start rounded-2xl border transition-colors min-w-0 ${
        compact ? 'p-2.5 gap-1 rounded-[14px]' : 'p-3 sm:p-3.5 gap-1.5 rounded-[16px]'
      } ${
        dish.needsReview && showReviewBadge
          ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300/90 dark:border-amber-700/70'
          : 'bg-slate-50/90 dark:bg-slate-800/75 border-slate-200/70 dark:border-slate-700/70'
      }`}
      title={dish.servingNote || condition || undefined}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span
          className={`${compact ? 'text-[22px]' : 'text-[26px] sm:text-[28px]'} leading-none select-none`}
          aria-hidden="true"
        >
          {emoji}
        </span>

        {!dish.isVegetarian && (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-800 text-[10px] font-semibold text-red-700 dark:text-red-300 shrink-0"
            title="Contains egg / non-vegetarian"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-400" />
            Non-veg
          </span>
        )}
      </div>

      <p
        className={`${
          compact ? 'text-[13px] leading-snug' : 'text-[14px] sm:text-[15px] leading-snug'
        } font-medium text-slate-900 dark:text-slate-100 break-words`}
      >
        {dish.name}
      </p>

      {condition && (
        <span className="text-[11px] font-medium text-chitkara dark:text-red-300 leading-tight">
          {condition}
        </span>
      )}

      {showReviewBadge && dish.needsReview && (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{dish.reviewNote || 'Needs review'}</span>
        </span>
      )}
    </div>
  );
};
