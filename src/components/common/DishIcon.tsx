import React from 'react';
import {
  Wheat,
  Salad,
  Coffee,
  CupSoda,
  Milk,
  Sandwich,
  Cookie,
  Apple,
  Egg,
  Citrus,
  CakeSlice,
  Soup,
  Utensils,
} from 'lucide-react';

export type DishIconKey =
  | 'egg'
  | 'coffee'
  | 'citrus'
  | 'drink'
  | 'milk'
  | 'dessert'
  | 'sandwich'
  | 'cookie'
  | 'bread'
  | 'salad'
  | 'fruit'
  | 'bowl'
  | 'default';

/**
 * Neutral outline Bowl icon matching Lucide's exact 24×24, strokeWidth=1.75 geometry.
 * Used honestly for Rice, Dal, Raita/Curd, Chilli Potato, Curries, and Custard
 * instead of misleading Flame, Milk Bottle, Ice Cream Cone, or Crossed Utensils icons.
 */
const BowlIcon: React.FC<{ className?: string; strokeWidth?: number }> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.75,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M3 11h18" />
    <path d="M4 11a8 8 0 0 0 16 0" />
    <path d="M9 19h6" />
  </svg>
);

/**
 * Pure, deterministic icon classifier with zero misleading icons:
 * - Paneer Bhurji -> 'bowl' (veg, NEVER egg!)
 * - Rice / Pulao / Biryani / Poha -> 'bowl' (NEVER flame!)
 * - Raita / Curd / Dahi -> 'bowl' (NEVER milk bottle!)
 * - Fruit Custard -> 'bowl' (NEVER ice-cream cone!)
 * - Chilli Potato -> 'bowl' (NEVER crossed utensils!)
 */
export function getDishIconKey(dishName: string | undefined | null): DishIconKey {
  if (!dishName || typeof dishName !== 'string') return 'default';
  const name = dishName.trim().toLowerCase();
  if (!name) return 'default';

  // Only match actual egg dishes — never bare "bhurji" (e.g. Paneer Bhurji is veg!)
  if (/\begg\b|\bomelette\b|\bomelet\b/.test(name)) return 'egg';

  // Beverages
  if (/\btea\b|\bchai\b|\bcoffee\b/.test(name)) return 'coffee';
  if (/\bnimbu\b|\blemon\b|\blime\b/.test(name)) return 'citrus';
  if (/\brooh afza\b|\bsharbat\b|\bshake\b|\bjuice\b|\bdrink\b/.test(name)) return 'drink';
  if (/\bmilk\b|\blassi\b|\bchaas\b/.test(name) && !/\bcornflakes\b/.test(name)) return 'milk';

  // Custard / kheer / halwa -> neutral bowl (never ice-cream cone!)
  if (/\bcustard\b|\bkheer\b|\bhalwa\b|\bdaliya\b|\braita\b|\bcurd\b|\bdahi\b|\bcornflakes\b/.test(name)) {
    return 'bowl';
  }

  // Baked / solid sweets
  if (/\bgulab jamun\b|\bjamun\b|\bjalebi\b|\bcake\b/.test(name)) return 'dessert';

  // Sandwiches / bread / pav
  if (/\bsandwich\b|\bcoleslaw\b|\bbread\b|\btoast\b|\bpav\b|\bburger\b/.test(name)) return 'sandwich';

  // Dry snacks
  if (/\bbiscuit\b|\bcookie\b|\bnamkeen\b|\bchips\b/.test(name)) return 'cookie';

  // Flatbreads & flour items
  if (/\bparatha\b|\broti\b|\bchapati\b|\bkulcha\b|\bbhature\b|\bpoori\b|\bpuri\b|\bnaan\b|\bsamosa\b|\bpakora\b/.test(name)) return 'bread';

  // Fresh fruit & salads
  if (/\bfruit\b|\bapple\b|\bbanana\b|\bmango\b/.test(name)) return 'fruit';
  if (/\bsalad\b|\bchana chat\b|\bchaat\b/.test(name)) return 'salad';

  // Rice, dals, curries, potato, paneer, pasta, soups -> clean neutral bowl
  if (/\brice\b|\bpulao\b|\bbiryani\b|\bkhichadi\b|\bkhichdi\b|\bpoha\b|\bdal\b|\bmasoor\b|\bmoong\b|\barhar\b|\brajma\b|\bkadhi\b|\bpaneer\b|\bchana\b|\bchanna\b|\bchole\b|\baloo\b|\bpotato\b|\bmix veg\b|\bvegetable\b|\bkofta\b|\bmanchurian\b|\bmushroom\b|\bsoya\b|\bchaap\b|\bkaddu\b|\bbaingan\b|\bshimla\b|\bnutri\b|\bmatar\b|\bcurry\b|\bmasala\b|\bpasta\b|\bmacaroni\b|\bnoodles\b|\bbhelpuri\b|\bbhel\b|\bbutter\b|\bpickle\b|\bchutney\b/.test(name)) {
    return 'bowl';
  }

  return 'default';
}

interface DishIconProps {
  dishName: string;
  className?: string;
}

/**
 * Single consistent outline icon set (uniform 1.75 stroke weight).
 */
export const DishIcon: React.FC<DishIconProps> = ({ dishName, className = 'w-[18px] h-[18px]' }) => {
  const key = getDishIconKey(dishName);
  const cls = `${className} shrink-0 text-[var(--label-secondary)]`;

  switch (key) {
    case 'egg':
      return <Egg className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'coffee':
      return <Coffee className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'citrus':
      return <Citrus className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'drink':
      return <CupSoda className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'milk':
      return <Milk className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'dessert':
      return <CakeSlice className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'sandwich':
      return <Sandwich className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'cookie':
      return <Cookie className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'bread':
      return <Wheat className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'salad':
      return <Salad className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'fruit':
      return <Apple className={cls} strokeWidth={1.75} aria-hidden="true" />;
    case 'bowl':
      return <BowlIcon className={cls} strokeWidth={1.75} />;
    default:
      return <Soup className={cls} strokeWidth={1.75} aria-hidden="true" />;
  }
};

export { Utensils };
