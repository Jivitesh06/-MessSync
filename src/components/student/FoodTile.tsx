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
  spanFullMobile?: boolean;
  highlighted?: boolean;
}

/**
 * Compact horizontal food tile:
 * - Reduces empty vertical space with crisp icon + dish name + right-aligned dietary mark.
 * - Supports brief 2s soft red highlight glow when jumped to from search results.
 */
export const FoodTile: React.FC<FoodTileProps> = ({
  dish,
  compact = false,
  showReviewBadge = false,
  servingCondition,
  spanFullMobile = false,
  highlighted = false,
}) => {
  const condition = servingCondition || dish.servingCondition;

  return (
    <div
      data-dish-id={dish.id}
      className={`flex items-center justify-between gap-2 min-w-0 rounded-[14px] transition-all duration-300 ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2.5 min-h-[48px]'
      } ${spanFullMobile ? 'col-span-2 sm:col-span-1' : ''} ${
        highlighted
          ? 'bg-[var(--accent-soft)] ring-2 ring-[var(--brand)] shadow-[0_0_0_4px_rgba(215,25,32,0.12)]'
          : dish.needsReview && showReviewBadge
          ? 'bg-[var(--alt-bg)] border border-[var(--alt-border)]'
          : 'bg-[var(--surface-secondary)]'
      }`}
      title={dish.servingNote || condition || undefined}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <DishIcon dishName={dish.name} className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'} />
        <div className="min-w-0 flex-1">
          <p
            className={`${
              compact ? 'text-[14px]' : 'text-[15px]'
            } font-medium text-[var(--label)] leading-snug break-words`}
          >
            {dish.name}
          </p>
          {condition && (
            <p className="text-caption text-[var(--brand)] leading-tight mt-0.5">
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

      <DietaryMark dishName={dish.name} isVegetarian={dish.isVegetarian} size="sm" />
    </div>
  );
};
