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
 * Apple-inspired individual food tile:
 * - Soft borderless secondary surface with balanced padding and corner radius.
 * - Consistent emoji positioning & crisp SF Pro dish typography (never truncated).
 * - Preserves non-vegetarian / egg indicators where relevant.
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
      className={`flex flex-col justify-between min-w-0 ${
        compact
          ? 'min-h-[72px] p-3 rounded-[14px] gap-1.5'
          : 'min-h-[90px] p-3.5 sm:p-4 rounded-[16px] gap-2'
      } ${
        dish.needsReview && showReviewBadge
          ? 'bg-[var(--alt-bg)] border border-[var(--alt-border)]'
          : 'bg-[var(--surface-secondary)] shadow-[var(--shadow-tile)]'
      }`}
      title={dish.servingNote || condition || undefined}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`${compact ? 'text-[23px]' : 'text-[28px]'} leading-none select-none`}
          aria-hidden="true"
        >
          {emoji}
        </span>

        {!dish.isVegetarian && (
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-500/10 text-[10px] font-semibold text-[var(--accent)] shrink-0"
            title="Contains egg / non-vegetarian"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            Non-veg
          </span>
        )}
      </div>

      <div className="space-y-0.5 min-w-0">
        <p
          className={`${
            compact ? 'text-[13.5px]' : 'text-[15px]'
          } font-medium text-[var(--text-primary)] tracking-[-0.01em] leading-[1.28] break-words`}
        >
          {dish.name}
        </p>

        {condition && (
          <p className="text-[11px] font-medium text-[var(--accent)] leading-tight">
            {condition}
          </p>
        )}

        {showReviewBadge && dish.needsReview && (
          <p className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--alt-label)] pt-0.5">
            <AlertCircle className="w-3 h-3 shrink-0" />
            <span>{dish.reviewNote || 'Needs review'}</span>
          </p>
        )}
      </div>
    </div>
  );
};
