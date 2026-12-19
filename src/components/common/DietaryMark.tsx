import React from 'react';

export type DietaryKind = 'veg' | 'egg' | 'nonveg';

/**
 * Classifies a dish accurately into Indian dietary categories.
 * "Paneer Bhurji" is strictly vegetarian ('veg') — only genuine egg/meat dishes
 * are classified as 'egg' or 'nonveg'.
 */
export function classifyDietary(dishName: string | undefined | null, isVegetarianFlag: boolean = true): DietaryKind {
  const name = (dishName || '').toLowerCase();
  if (/\bchicken\b|\bmutton\b|\bfish\b|\bprawn\b|\bmeat\b/.test(name)) {
    return 'nonveg';
  }
  if (/\begg\b|\bomelette\b|\bomelet\b/.test(name)) {
    return 'egg';
  }
  if (!isVegetarianFlag) {
    return 'egg';
  }
  return 'veg';
}

interface DietaryMarkProps {
  dishName?: string;
  isVegetarian?: boolean;
  kind?: DietaryKind;
  showText?: boolean;
  size?: 'sm' | 'md';
}

const LABELS: Record<DietaryKind, { short: string; sr: string; colorVar: string }> = {
  veg: { short: 'Veg', sr: 'Vegetarian', colorVar: 'var(--diet-veg)' },
  egg: { short: 'Egg', sr: 'Contains egg', colorVar: 'var(--diet-egg)' },
  nonveg: { short: 'Non-veg', sr: 'Non-vegetarian', colorVar: 'var(--diet-nonveg)' },
};

/**
 * Standard Indian square-and-dot dietary indicator with accessible text label.
 * Never relies on color alone — uses shape + optional visible text + aria-label.
 */
export const DietaryMark: React.FC<DietaryMarkProps> = ({
  dishName,
  isVegetarian = true,
  kind,
  showText = false,
  size = 'md',
}) => {
  const resolved = kind || classifyDietary(dishName, isVegetarian);
  const meta = LABELS[resolved];
  const dim = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const dot = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2';

  return (
    <span
      className="inline-flex items-center gap-1.5 shrink-0"
      role="img"
      aria-label={meta.sr}
      title={meta.sr}
    >
      <span
        className={`${dim} rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0`}
        style={{ borderColor: meta.colorVar }}
        aria-hidden="true"
      >
        {resolved === 'nonveg' ? (
          <span
            className="w-0 h-0 border-l-[4px] border-r-[4px] border-b-[7px] border-l-transparent border-r-transparent"
            style={{ borderBottomColor: meta.colorVar }}
          />
        ) : (
          <span
            className={`${dot} rounded-full`}
            style={{ backgroundColor: meta.colorVar }}
          />
        )}
      </span>
      {showText && (
        <span
          className="text-[13px] font-medium leading-none"
          style={{ color: meta.colorVar }}
        >
          {meta.short}
        </span>
      )}
    </span>
  );
};
