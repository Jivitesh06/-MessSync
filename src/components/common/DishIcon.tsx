import React from 'react';
import {
  Soup,
  Wheat,
  Salad,
  Coffee,
  CupSoda,
  Milk,
  Sandwich,
  Cookie,
  Apple,
  Egg,
  UtensilsCrossed,
  Flame,
  Citrus,
  Droplets,
  IceCreamCone,
  Sprout,
  LucideIcon,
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
  | 'condiment'
  | 'rice'
  | 'dal'
  | 'curry'
  | 'default';

/**
 * Pure, deterministic icon classifier replacing misleading emojis.
 * Critical fix: "Paneer Bhurji" maps to 'curry' (vegetarian), NEVER 'egg'.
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
  if (/\bmilk\b|\bcornflakes\b|\bcorn flakes\b|\bcurd\b|\braita\b|\bdahi\b|\blassi\b|\bchaas\b/.test(name)) return 'milk';

  // Desserts
  if (/\bgulab jamun\b|\bjamun\b|\bhalwa\b|\bkheer\b|\bcustard\b|\bsweet\b|\bpudding\b|\bice cream\b/.test(name)) return 'dessert';

  // Breads / sandwiches / snacks
  if (/\bsandwich\b|\bcoleslaw\b|\bbread\b|\btoast\b|\bpav\b|\bburger\b/.test(name)) return 'sandwich';
  if (/\bbiscuit\b|\bcookie\b|\bnamkeen\b|\bchips\b/.test(name)) return 'cookie';
  if (/\bparatha\b|\broti\b|\bchapati\b|\bkulcha\b|\bbhature\b|\bpoori\b|\bpuri\b|\bnaan\b|\bsamosa\b|\bpakora\b/.test(name)) return 'bread';

  // Fruit & salad
  if (/\bfruit\b|\bapple\b|\bbanana\b|\bmango\b/.test(name)) return 'fruit';
  if (/\bsalad\b|\bchana chat\b|\bchaat\b/.test(name)) return 'salad';

  // Condiments
  if (/\bbutter\b|\bpickle\b|\bachar\b|\bchutney\b/.test(name)) return 'condiment';

  // Grains & mains
  if (/\brice\b|\bpulao\b|\bbiryani\b|\bkhichadi\b|\bkhichdi\b|\bpoha\b|\bdaliya\b|\bpasta\b|\bmacaroni\b|\bnoodles\b/.test(name)) return 'rice';
  if (/\bdal\b|\bmasoor\b|\bmoong\b|\barhar\b|\brajma\b|\bkadhi\b/.test(name)) return 'dal';
  if (/\bpaneer\b|\bchana\b|\bchanna\b|\bchole\b|\baloo\b|\bmix veg\b|\bvegetable\b|\bkofta\b|\bmanchurian\b|\bmushroom\b|\bsoya\b|\bchaap\b|\bkaddu\b|\bbaingan\b|\bshimla\b|\bnutri\b|\bmatar\b|\bcurry\b|\bmasala\b|\bbhelpuri\b|\bbhel\b/.test(name)) return 'curry';

  return 'default';
}

const ICON_COMPONENTS: Record<DishIconKey, LucideIcon> = {
  egg: Egg,
  coffee: Coffee,
  citrus: Citrus,
  drink: CupSoda,
  milk: Milk,
  dessert: IceCreamCone,
  sandwich: Sandwich,
  cookie: Cookie,
  bread: Wheat,
  salad: Salad,
  fruit: Apple,
  condiment: Droplets,
  rice: Flame,
  dal: Soup,
  curry: Sprout,
  default: UtensilsCrossed,
};

interface DishIconProps {
  dishName: string;
  className?: string;
}

/**
 * Single consistent outline icon set (Lucide, uniform 1.75 stroke weight).
 */
export const DishIcon: React.FC<DishIconProps> = ({ dishName, className = 'w-5 h-5' }) => {
  const key = getDishIconKey(dishName);
  const Icon = ICON_COMPONENTS[key];
  return <Icon className={`${className} shrink-0 text-[var(--label-secondary)]`} strokeWidth={1.75} aria-hidden="true" />;
};
