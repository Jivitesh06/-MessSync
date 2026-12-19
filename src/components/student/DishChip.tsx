import React from 'react';
import { Dish } from '@/types/menu';
import { resolveDishStructure } from '@/utils/menuItemUtils';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface DishChipProps {
  dish: Dish;
  showReviewBadge?: boolean;
  isToday?: boolean;
  compact?: boolean;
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
}) => {
  const resolved = resolveDishStructure(dish);

  // 1. Alternative Group Container (ANY ONE / OR — informational, never selectable)
  if (resolved.itemType === 'alternative' && resolved.options.length >= 2) {
    const hasConfirmed = Boolean(resolved.confirmedOptionId);

    return (
      <div
        className={`${
          compact ? 'p-2 rounded-lg text-[11px] w-full' : 'px-2.5 py-2 rounded-xl text-[12.5px] sm:text-sm w-full'
        } border ${
          dish.needsReview
            ? 'bg-amber-50 border-amber-400'
            : hasConfirmed
            ? 'bg-emerald-50/40 border-emerald-200/90'
            : 'bg-amber-50/60 border-amber-200/90'
        } transition-all`}
        role="group"
        aria-label={`Alternatives: ${resolved.options.map((o) => o.name).join(' or ')}`}
      >
        {/* Header micro-labels */}
        <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
          <span
            className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-xs ${
              hasConfirmed
                ? 'text-emerald-800 bg-emerald-100/90'
                : 'text-amber-800 bg-amber-100/90'
            }`}
          >
            Any One
          </span>
          <span
            className={`text-[10px] font-medium ${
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

        {/* Options list separated by crisp OR divider */}
        <div className="space-y-0.5">
          {resolved.options.map((opt, idx) => {
            const isConfirmedOption = hasConfirmed && resolved.confirmedOptionId === opt.id;
            const isDimmedOption = hasConfirmed && !isConfirmedOption;

            return (
              <React.Fragment key={opt.id}>
                {idx > 0 && (
                  <div className="flex items-center gap-2 py-0.5" aria-hidden="true">
                    <span className="h-px flex-1 bg-amber-200/80" />
                    <span className="text-[9px] font-bold tracking-widest text-amber-700/80 uppercase">
                      OR
                    </span>
                    <span className="h-px flex-1 bg-amber-200/80" />
                  </div>
                )}

                <div
                  className={`flex items-center justify-between gap-1.5 rounded-lg px-2 py-0.5 ${
                    isConfirmedOption
                      ? 'bg-emerald-100/75 border border-emerald-300/80 text-emerald-950 font-semibold'
                      : isDimmedOption
                      ? 'opacity-55 text-slate-500 line-through decoration-slate-400/70'
                      : 'text-slate-800 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <VegDot isVegetarian={opt.isVegetarian} size={compact ? 'sm' : 'md'} />
                    <span className="leading-snug">{opt.name}</span>
                    {opt.servingCondition && (
                      <span className="text-[10px] font-medium text-slate-500 no-underline inline-block">
                        {opt.servingCondition}
                      </span>
                    )}
                  </div>

                  {isConfirmedOption && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-700 shrink-0"
                      aria-label="Confirmed dish"
                    />
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>

        {/* Subtle alternate-week availability note */}
        {!compact && (
          <p className="text-[10px] text-slate-500 mt-1 leading-tight">
            Alternate-week item &mdash; served subject to availability.
          </p>
        )}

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

  // 2. Special-frequency single dish (e.g. served once a month)
  if (resolved.itemType === 'special_frequency') {
    return (
      <div
        className={`inline-flex items-center flex-wrap gap-1.5 ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12.5px] sm:text-[13px]'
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

  // 3. Regular dish chip (crisp compact mobile density)
  return (
    <div
      className={`inline-flex items-center gap-1.5 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[12.5px] sm:text-[13px]'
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
 * and places alternative-group containers neatly below without awkward vertical gaps.
 */
export const MealDishesGrid: React.FC<{
  dishes: Dish[];
  isToday?: boolean;
  compact?: boolean;
  showReviewBadge?: boolean;
}> = ({ dishes, isToday = false, compact = false, showReviewBadge = true }) => {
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
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {regularDishes.length > 0 && (
        <div className={`flex flex-wrap ${compact ? 'gap-1' : 'gap-1.5'}`}>
          {regularDishes.map((dish) => (
            <DishChip
              key={dish.id}
              dish={dish}
              isToday={isToday}
              compact={compact}
              showReviewBadge={showReviewBadge}
            />
          ))}
        </div>
      )}

      {altDishes.length > 0 && (
        <div className={`grid ${compact ? 'grid-cols-1 gap-1.5' : 'grid-cols-1 sm:grid-cols-2 gap-1.5'}`}>
          {altDishes.map((dish) => (
            <DishChip
              key={dish.id}
              dish={dish}
              isToday={isToday}
              compact={compact}
              showReviewBadge={showReviewBadge}
            />
          ))}
        </div>
      )}
    </div>
  );
};
