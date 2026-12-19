import React from 'react';
import { Dish } from '@/types/menu';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { FoodTile } from './FoodTile';
import { AlternativeFoodTile } from './AlternativeFoodTile';

interface FoodGridProps {
  dishes: Dish[];
  isToday?: boolean;
  compact?: boolean;
  showReviewBadge?: boolean;
}

/**
 * Responsive Food Tile Grid:
 * - 2 balanced columns on mobile, 3 on tablet/desktop.
 * - Alternative "/" groups span the full width cleanly inside the grid.
 */
export const FoodGrid: React.FC<FoodGridProps> = ({
  dishes,
  isToday = false,
  compact = false,
  showReviewBadge = false,
}) => {
  if (!dishes || dishes.length === 0) {
    return (
      <p className="text-[14px] text-[var(--text-secondary)] py-2">
        No dishes listed for this meal.
      </p>
    );
  }

  return (
    <div
      className={`grid grid-cols-2 sm:grid-cols-3 ${
        compact ? 'gap-2.5' : 'gap-2.5 sm:gap-3'
      }`}
    >
      {dishes.map((dish) => {
        const resolved = resolveDishStructure(dish);
        if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
          return (
            <AlternativeFoodTile
              key={dish.id}
              dish={dish}
              isToday={isToday}
              compact={compact}
              showReviewBadge={showReviewBadge}
            />
          );
        }

        return (
          <FoodTile
            key={dish.id}
            dish={dish}
            compact={compact}
            showReviewBadge={showReviewBadge}
            servingCondition={
              resolved.itemType === 'special_frequency'
                ? resolved.servingCondition
                : undefined
            }
          />
        );
      })}
    </div>
  );
};
