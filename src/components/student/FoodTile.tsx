import React from 'react';
import { Dish } from '@/types/menu';
import { DietaryMark } from '@/components/common/DietaryMark';
import { DishIcon } from '@/components/common/DishIcon';
import { AlertCircle } from 'lucide-react';

interface FoodTileProps {
  dish: Dish;
  compact?: boolean;
  showReviewBadge?: boolean;
  servingCondition?: string;
}

/**
 * Clean food tile using ONE consistent outline icon set (Lucide, 1.75 stroke)
 * and the standard Indian Veg / Egg / Non-veg square-and-dot mark on EVERY dish.
 */
export const FoodTile: React.FC<FoodTileProps> = ({
  dish,
  compact = false,
  showReviewBadge = false,
  servingCondition,
}) => {
  const condition = servingCondition || dish.servingCondition;

  return (
    <div
      className={`flex flex-col justify-between min-w-0 ${
        compact
          ? 'min-h-[72px] p-3 rounded-[14px] gap-1.5'
          : 'min-h-[84px] p-3.5 rounded-[16px] gap-2'
      } ${
        dish.needsReview && showReviewBadge
          ? 'bg-[var(--alt-bg)] border border-[var(--alt-border)]'
          : 'bg-[var(--surface-secondary)]'
      }`}
      title={dish.servingNote || condition || undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <DishIcon dishName={dish.name} className={compact ? 'w-[18px] h-[18px]' : 'w-5 h-5'} />
        <DietaryMark dishName={dish.name} isVegetarian={dish.isVegetarian} size={compact ? 'sm' : 'md'} />
      </div>

      <div className="space-y-0.5 min-w-0">
        <p
          className={`${
            compact ? 'text-[15px]' : 'text-body'
          } text-[var(--label)] break-words`}
        >
          {dish.name}
        </p>

        {condition && (
          <p className="text-caption text-[var(--brand)] leading-tight">
            {condition}
          </p>
        )}

        {showReviewBadge && dish.needsReview && (
          <p className="inline-flex items-center gap-1 text-caption text-[var(--alt-label)] pt-0.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{dish.reviewNote || 'Needs review'}</span>
          </p>
        )}
      </div>
    </div>
  );
};
