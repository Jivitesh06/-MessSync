import { Dish, DishAlternativeOption, MenuItemType } from '@/types/menu';

const ONCE_A_MONTH_REGEX = /\s*\(\s*once\s+a\s+month\s*\)\s*/i;
const NON_VEG_REGEX = /\b(egg|chicken|mutton|fish|meat|prawn)\b/i;

export function inferIsVegetarianFromName(name: string): boolean {
  return !NON_VEG_REGEX.test(name);
}

/**
 * Extracts a clean option label + optional serving condition (e.g. "Once a month").
 * Never splits on "&".
 */
function parseOptionSegment(
  rawSegment: string,
  baseId: string,
  index: number,
  fallbackVeg: boolean
): DishAlternativeOption {
  const hasMonthly = ONCE_A_MONTH_REGEX.test(rawSegment);
  const cleanedName = rawSegment.replace(ONCE_A_MONTH_REGEX, ' ').replace(/\s+/g, ' ').trim();
  const isVeg = NON_VEG_REGEX.test(cleanedName) ? false : fallbackVeg;

  return {
    id: `${baseId}-opt-${index + 1}`,
    name: cleanedName,
    isVegetarian: isVeg,
    ...(hasMonthly ? { servingCondition: 'Once a month' } : {}),
  };
}

/**
 * Backward-compatible resolver:
 * Ensures both new structured dishes (with `itemType`, `options`, `alternativeGroup`)
 * and legacy cached dishes (plain string containing `/`) resolve to a uniform structure.
 * Never treats `&` as an alternative separator.
 */
export function resolveDishStructure(dish: Dish): {
  itemType: MenuItemType;
  alternativeGroup?: string;
  options: DishAlternativeOption[];
  confirmedOptionId?: string;
  confirmedDishName?: string;
  servingCondition?: string;
} {
  // Structured alternative options already present
  if (
    (dish.itemType === 'alternative' || dish.isAlternative) &&
    Array.isArray(dish.options) &&
    dish.options.length >= 2
  ) {
    const confirmedOpt = dish.confirmedOptionId
      ? dish.options.find((o) => o.id === dish.confirmedOptionId)
      : undefined;
    return {
      itemType: 'alternative',
      alternativeGroup: dish.alternativeGroup || `${dish.id}-alt`,
      options: dish.options,
      confirmedOptionId: confirmedOpt?.id,
      confirmedDishName: confirmedOpt?.name || dish.confirmedDishName,
      servingCondition:
        dish.servingCondition || 'Alternate weeks · Subject to availability',
    };
  }

  // Legacy plain-string alternative dish separated by "/" (never "&")
  if (dish.name && dish.name.includes('/')) {
    const parts = dish.name
      .split('/')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (parts.length >= 2) {
      const options = parts.map((p, idx) =>
        parseOptionSegment(p, dish.id, idx, dish.isVegetarian)
      );
      const confirmedOpt = dish.confirmedOptionId
        ? options.find((o) => o.id === dish.confirmedOptionId)
        : undefined;
      return {
        itemType: 'alternative',
        alternativeGroup: dish.alternativeGroup || `${dish.id}-alt`,
        options,
        confirmedOptionId: confirmedOpt?.id,
        confirmedDishName: confirmedOpt?.name || dish.confirmedDishName,
        servingCondition:
          dish.servingCondition || 'Alternate weeks · Subject to availability',
      };
    }
  }

  // Special-frequency single dish
  if (
    dish.itemType === 'special_frequency' ||
    ONCE_A_MONTH_REGEX.test(dish.name) ||
    (dish.servingCondition && dish.servingCondition.toLowerCase().includes('month'))
  ) {
    return {
      itemType: 'special_frequency',
      options: [],
      servingCondition:
        dish.servingCondition ||
        (ONCE_A_MONTH_REGEX.test(dish.name) ? 'Once a month' : dish.servingNote),
    };
  }

  return {
    itemType: 'regular',
    options: [],
    servingCondition: dish.servingCondition,
  };
}

/**
 * Formats an array of alternative options back into a canonical readable dish name.
 */
export function formatAlternativeGroupName(options: DishAlternativeOption[]): string {
  return options
    .map((o) =>
      o.servingCondition && !o.name.toLowerCase().includes(o.servingCondition.toLowerCase())
        ? `${o.name} (${o.servingCondition})`
        : o.name
    )
    .join(' / ');
}

/**
 * Splits a dish string containing "/" into structured alternative options for OCR or editor import.
 * Explicitly does NOT split on "&".
 */
export function parseSlashAlternativeInput(
  rawText: string,
  baseId: string
): DishAlternativeOption[] {
  const parts = rawText
    .split('/')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return parts.map((p, idx) =>
    parseOptionSegment(p, baseId, idx, inferIsVegetarianFromName(p))
  );
}
