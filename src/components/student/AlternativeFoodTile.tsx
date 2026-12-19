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
}

/**
 * Shared-outline "ANY ONE" choice container with clear "or" divider,
 * uniform outline icons, and standard Indian dietary mark on every option.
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
        compact ? 'p-3 rounded-[14px]' : 'p-3.5 rounded-[16px]'
      } ${
        hasConfirmed
          ? 'bg-[var(--success-soft)] border-[var(--success)]/30'
          : 'bg-[var(--alt-bg)] border-[var(--alt-border)]'
      }`}
      role="group"
      aria-label={`Any one of: ${resolved.options.map((o) => o.name).join(' or ')}`}
    >
      <div className="flex items-center justify-between gap-2 mb-2.5">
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

      <div className="space-y-2">
        {resolved.options.map((opt, idx) => {
          const isConfirmedOption = hasConfirmed && resolved.confirmedOptionId === opt.id;
          const isDimmed = hasConfirmed && !isConfirmedOption;

          return (
            <React.Fragment key={opt.id}>
              {idx > 0 && (
                <div className="flex items-center gap-2.5" aria-hidden="true">
                  <span className="flex-1 h-px bg-[var(--alt-border)]" />
                  <span className="text-caption font-semibold uppercase tracking-[0.06em] text-[var(--alt-label)]">
                    or
                  </span>
                  <span className="flex-1 h-px bg-[var(--alt-border)]" />
                </div>
              )}

              <div
                className={`flex items-center justify-between gap-3 min-w-0 ${
                  isConfirmedOption
                    ? 'text-[var(--label)] font-semibold'
                    : isDimmed
                    ? 'opacity-50 line-through text-[var(--label-secondary)]'
                    : 'text-[var(--label)] font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <DishIcon dishName={opt.name} className="w-[18px] h-[18px]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className={`${compact ? 'text-[15px]' : 'text-body'} break-words`}>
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
                      <span className="text-caption text-[var(--brand)] no-underline block mt-0.5">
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
        <div className="mt-2.5 flex items-center gap-1.5 text-caption text-[var(--alt-label)]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{dish.reviewNote || 'Review alternative group before publishing'}</span>
        </div>
      )}
    </div>
  );
};
