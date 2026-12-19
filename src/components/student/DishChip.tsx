import React from 'react';
import { Dish } from '@/types/menu';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface DishChipProps {
  dish: Dish;
  showReviewBadge?: boolean;
  isToday?: boolean;
  compact?: boolean;
  tight?: boolean;
}

const VegDot: React.FC<{ isVegetarian: boolean; size?: 'sm' | 'md' }> = ({
  isVegetarian,
  size = 'md',
}) => (
  <span
    className={`${
      size === 'sm' ? 'w-3 h-3' : 'w-3 h-3 sm:w-3.5 sm:h-3.5'
    } rounded-xs border flex items-center justify-center shrink-0 ${
      isVegetarian ? 'border-emerald-600 bg-white' : 'border-red-700 bg-white'
    }`}
    title={isVegetarian ? 'Vegetarian' : 'Contains Egg / Non-Veg'}
  >
    <span
      className="w-1.5 h-1.5 rounded-full"
      style={{ backgroundColor: isVegetarian ? '#059669' : '#b91c1c' }}
    />
  </span>
);

export const DishChip: React.FC<DishChipProps> = ({
  dish,
  showReviewBadge = true,
  isToday = false,
  compact = false,
  tight = false,
}) => {
  const resolved = resolveDishStructure(dish);

  // 1. Compact Alternative Group Container (ANY ONE / OR — informational only)
  if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
    const hasConfirmed = Boolean(resolved.confirmedOptionId);
    const hasLongLabel =
      resolved.options.length > 2 ||
      resolved.options.some((o) => o.name.length > 18 || Boolean(o.servingCondition));

    return (
      <div
        className={`${
          compact ? 'px-2 py-1.5 rounded-lg text-[11px]' : 'px-2.5 py-1.5 rounded-xl text-[12px] sm:text-[13px]'
        } w-full border ${
          dish.needsReview
            ? 'bg-amber-50 border-amber-400'
            : hasConfirmed
            ? 'bg-emerald-50/45 border-emerald-200/90'
            : 'bg-amber-50/65 border-amber-200/90'
        } transition-all`}
        role="group"
        aria-label={`Alternatives: ${resolved.options.map((o) => o.name).join(' or ')}`}
      >
        {/* Ultra-compact single header row */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <span
            className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs leading-none shrink-0 ${
              hasConfirmed
                ? 'text-emerald-800 bg-emerald-100'
                : 'text-amber-800 bg-amber-100'
            }`}
          >
            Any One
          </span>
          <span
            className={`text-[10px] font-medium leading-none truncate ${
              hasConfirmed ? 'text-emerald-700' : 'text-amber-700/90'
            }`}
          >
            {hasConfirmed
              ? isToday
                ? 'Confirmed for today'
                : 'Confirmed'
              : 'Subject to availability'}
          </span>
        </div>

        {/* Side-by-side inline row for short pairs; clean wrapped row for longer pairs */}
        <div
          className={`flex items-center ${
            hasLongLabel && !compact ? 'flex-wrap gap-1.5' : 'flex-wrap gap-x-1.5 gap-y-1'
          }`}
        >
          {resolved.options.map((opt, idx) => {
            const isConfirmedOption = hasConfirmed && resolved.confirmedOptionId === opt.id;
            const isDimmedOption = hasConfirmed && !isConfirmedOption;

            return (
              <React.Fragment key={opt.id}>
                {idx > 0 && (
                  <span
                    className="text-[9px] font-extrabold tracking-wider text-amber-800 bg-amber-100/90 border border-amber-300/70 px-1.5 py-0.5 rounded-full uppercase leading-none shrink-0"
                    aria-label="or"
                  >
                    OR
                  </span>
                )}

                <span
                  className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 min-w-0 ${
                    isConfirmedOption
                      ? 'bg-emerald-100/80 border border-emerald-300/80 text-emerald-950 font-semibold'
                      : isDimmedOption
                      ? 'opacity-55 text-slate-500 line-through decoration-slate-400/70'
                      : 'bg-white/85 border border-amber-200/70 text-slate-800 font-medium'
                  }`}
                >
                  <VegDot isVegetarian={opt.isVegetarian} size={compact ? 'sm' : 'md'} />
                  <span className="leading-snug">{opt.name}</span>
                  {opt.servingCondition && (
                    <span className="text-[10px] font-medium text-chitkara/90 no-underline shrink-0">
                      ({opt.servingCondition})
                    </span>
                  )}
                  {isConfirmedOption && (
                    <CheckCircle2
                      className="w-3 h-3 text-emerald-700 shrink-0"
                      aria-label="Confirmed dish"
                    />
                  )}
                </span>
              </React.Fragment>
            );
          })}
        </div>

        {/* OCR review badge if flagged */}
        {showReviewBadge && dish.needsReview && (
          <div className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded-xs">
            <AlertCircle className="w-3 h-3 text-amber-700 shrink-0" />
            <span>{dish.reviewNote || 'Review alternative group before publishing'}</span>
          </div>
        )}
      </div>
    );
  }

  // 2. Special-frequency single dish
  if (resolved.itemType === 'special_frequency') {
    return (
      <div
        className={`inline-flex items-center flex-wrap gap-1.5 ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12px] sm:text-[13px]'
        } rounded-lg border bg-red-50/45 border-red-200/80 text-slate-900 font-medium transition-all`}
        title={resolved.servingCondition || dish.servingNote}
      >
        <VegDot isVegetarian={dish.isVegetarian} size={compact ? 'sm' : 'md'} />
        <span className="leading-tight">{dish.name}</span>
        {resolved.servingCondition && (
          <span className="text-[10px] font-medium text-chitkara/90">
            {resolved.servingCondition}
          </span>
        )}
        {showReviewBadge && dish.needsReview && (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-xs">
            <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
            <span>Review</span>
          </span>
        )}
      </div>
    );
  }

  // 3. Regular dish chip
  return (
    <div
      className={`inline-flex items-center ${
        compact
          ? 'gap-1 px-2 py-0.5 text-[11px]'
          : tight
          ? 'gap-1 px-2 py-0.5 text-[11.5px] sm:text-[12.5px] sm:px-2.5 sm:py-1'
          : 'gap-1.5 px-2.5 py-1 text-[12px] sm:text-[13px]'
      } rounded-lg border font-medium transition-all ${
        dish.needsReview
          ? 'bg-amber-50/70 border-amber-300/80 text-amber-900'
          : dish.isSpecial
          ? 'bg-red-50/60 border-red-200 text-slate-900 shadow-2xs'
          : 'bg-slate-50/70 sm:bg-white border-slate-200/90 text-slate-800'
      }`}
      title={dish.servingNote || undefined}
    >
      <VegDot isVegetarian={dish.isVegetarian} size={compact ? 'sm' : 'md'} />
      <span className="leading-tight">{dish.name}</span>
      {dish.isSpecial && (
        <span className="flex items-center text-[9px] uppercase font-bold tracking-wider text-chitkara bg-red-100/70 px-1 py-0.5 rounded-xs">
          Special
        </span>
      )}
      {showReviewBadge && dish.needsReview && (
        <span
          className="flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-100 px-1 py-0.5 rounded-xs"
          title={dish.reviewNote || 'Flagged for administrator review'}
        >
          <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
          <span className="hidden sm:inline">Review</span>
        </span>
      )}
    </div>
  );
};

/**
 * Shared meal dish-list layout: keeps regular chips tightly grouped together
 * and stacks compact inline OR alternative groups cleanly underneath.
 */
export const MealDishesGrid: React.FC<{
  dishes: Dish[];
  isToday?: boolean;
  compact?: boolean;
  tight?: boolean;
  showReviewBadge?: boolean;
}> = ({ dishes, isToday = false, compact = false, tight = false, showReviewBadge = true }) => {
  const regularDishes: Dish[] = [];
  const altDishes: Dish[] = [];

  dishes.forEach((d) => {
    const resolved = resolveDishStructure(d);
    if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
      altDishes.push(d);
    } else {
      regularDishes.push(d);
    }
  });

  return (
    <div className="space-y-1.5">
      {regularDishes.length > 0 && (
        <div className={`flex flex-wrap ${compact || tight ? 'gap-1 sm:gap-1.5' : 'gap-1.5'}`}>
          {regularDishes.map((dish) => (
            <DishChip
              key={dish.id}
              dish={dish}
              isToday={isToday}
              compact={compact}
              tight={tight}
              showReviewBadge={showReviewBadge}
            />
          ))}
        </div>
      )}

      {altDishes.length > 0 && (
        <div className="space-y-1.5">
          {altDishes.map((dish) => (
            <DishChip
              key={dish.id}
              dish={dish}
              isToday={isToday}
              compact={compact}
              tight={tight}
              showReviewBadge={showReviewBadge}
            />
          ))}
        </div>
      )}
    </div>
  );
};
