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
  highlightedDishId?: string | null;
}

/**
 * Balanced responsive Food Tile Grid:
 * - Compact 2-column grid on mobile (3 on larger screens).
 * - Prevents lone orphan tiles by stretching the last regular tile in an odd run across 2 mobile columns.
 * - Alternative "/" groups span full width cleanly.
 */
export const FoodGrid: React.FC<FoodGridProps> = ({
  dishes,
  isToday = false,
  compact = false,
  showReviewBadge = false,
  highlightedDishId = null,
}) => {
  if (!dishes || dishes.length === 0) {
    return (
      <p className="text-meta text-[var(--label-secondary)] py-2">
        No dishes listed for this meal.
      </p>
    );
  }

  // Group contiguous regular dishes so we can detect odd runs and avoid lone orphan tiles
  const regularRunSpans = new Set<string>();
  let currentRun: Dish[] = [];

  const flushRun = () => {
    if (currentRun.length % 2 === 1) {
      regularRunSpans.add(currentRun[currentRun.length - 1].id);
    }
    currentRun = [];
  };

  dishes.forEach((d) => {
    const resolved = resolveDishStructure(d);
    if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
      flushRun();
    } else {
      currentRun.push(d);
    }
  });
  flushRun();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      {dishes.map((dish) => {
        const resolved = resolveDishStructure(dish);
        const isHighlighted = Boolean(highlightedDishId && highlightedDishId === dish.id);

        if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
          return (
            <AlternativeFoodTile
              key={dish.id}
              dish={dish}
              isToday={isToday}
              compact={compact}
              showReviewBadge={showReviewBadge}
              highlighted={isHighlighted}
            />
          );
        }

        return (
          <FoodTile
            key={dish.id}
            dish={dish}
            compact={compact}
            showReviewBadge={showReviewBadge}
            spanFullMobile={regularRunSpans.has(dish.id)}
            highlighted={isHighlighted}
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
