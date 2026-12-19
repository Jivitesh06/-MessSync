import React from 'react';
import { Dish } from '@/types/menu';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { DietaryMark } from '@/components/common/DietaryMark';
import { DishIcon } from '@/components/common/DishIcon';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AlternativeFoodTileProps {
  dish: Dish;
  isToday?: boolean;
  compact?: boolean;
  showReviewBadge?: boolean;
  highlighted?: boolean;
}

/**
 * Shared-outline "ANY ONE" choice tile with compact alignment and 2s search highlight support.
 */
export const AlternativeFoodTile: React.FC<AlternativeFoodTileProps> = ({
  dish,
  isToday = false,
  compact = false,
  showReviewBadge = false,
  highlighted = false,
}) => {
  const resolved = resolveDishStructure(dish);
  const hasConfirmed = Boolean(resolved.confirmedOptionId);

  return (
    <div
      data-dish-id={dish.id}
      className={`col-span-full border min-w-0 rounded-[14px] transition-all duration-300 ${
        compact ? 'px-3 py-2.5' : 'px-3.5 py-3'
      } ${
        highlighted
          ? 'bg-[var(--accent-soft)] border-[var(--brand)] ring-2 ring-[var(--brand)] shadow-[0_0_0_4px_rgba(215,25,32,0.12)]'
          : hasConfirmed
          ? 'bg-[var(--success-soft)] border-[var(--success)]/30'
          : 'bg-[var(--alt-bg)] border-[var(--alt-border)]'
      }`}
      role="group"
      aria-label={`Any one of: ${resolved.options.map((o) => o.name).join(' or ')}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span
          className="text-caption font-semibold uppercase tracking-[0.05em] leading-none"
          style={{ color: hasConfirmed ? 'var(--success)' : 'var(--alt-label)' }}
        >
          Any one
        </span>
        {hasConfirmed && (
          <span
            className="text-caption font-medium leading-none"
            style={{ color: 'var(--success)' }}
          >
            {isToday ? 'Confirmed today' : 'Confirmed'}
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        {resolved.options.map((opt, idx) => {
          const isConfirmedOption = hasConfirmed && resolved.confirmedOptionId === opt.id;
          const isDimmed = hasConfirmed && !isConfirmedOption;

          return (
            <React.Fragment key={opt.id}>
              {idx > 0 && (
                <div className="flex items-center gap-2" aria-hidden="true">
                  <span className="flex-1 h-px bg-[var(--alt-border)]" />
                  <span className="text-caption font-semibold uppercase tracking-[0.06em] text-[var(--alt-label)] leading-none">
                    or
                  </span>
                  <span className="flex-1 h-px bg-[var(--alt-border)]" />
                </div>
              )}

              <div
                className={`flex items-center justify-between gap-2.5 min-w-0 ${
                  isConfirmedOption
                    ? 'text-[var(--label)] font-semibold'
                    : isDimmed
                    ? 'opacity-50 line-through text-[var(--label-secondary)]'
                    : 'text-[var(--label)] font-medium'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <DishIcon dishName={opt.name} className="w-[18px] h-[18px]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className={`${compact ? 'text-[14px]' : 'text-[15px]'} leading-snug break-words`}>
                        {opt.name}
                      </span>
                      {isConfirmedOption && (
                        <CheckCircle2
                          className="w-4 h-4 shrink-0"
                          style={{ color: 'var(--success)' }}
                          strokeWidth={2}
                          aria-label="Confirmed option"
                        />
                      )}
                    </div>
                    {opt.servingCondition && (
                      <span className="text-caption text-[var(--brand)] no-underline block">
                        {opt.servingCondition}
                      </span>
                    )}
                  </div>
                </div>

                <DietaryMark dishName={opt.name} isVegetarian={opt.isVegetarian} size="sm" />
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {showReviewBadge && dish.needsReview && (
        <div className="mt-2 flex items-center gap-1.5 text-caption text-[var(--alt-label)]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{dish.reviewNote || 'Review alternative group before publishing'}</span>
        </div>
      )}
    </div>
  );
};
