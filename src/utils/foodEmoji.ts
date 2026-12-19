/**
 * Centralized, deterministic food emoji mapping utility.
 * Maps dish names to relevant emojis without modifying stored menu data
 * or substituting proper vegetarian / non-vegetarian dietary indicators.
 */

const EXACT_AND_KEYWORD_RULES: Array<{ test: RegExp; emoji: string }> = [
  // Egg / non-veg (check early so "Paneer & Egg Curry" gets 🥚)
  { test: /\begg\b|\bbhurji\b|\bomelette\b|\bomelet\b/i, emoji: '🥚' },

  // Beverages
  { test: /\bcold coffee\b|\bcoffee\b/i, emoji: '🧋' },
  { test: /\btea\b|\bchai\b/i, emoji: '☕' },
  { test: /\bnimbu\b|\blemonade\b|\blime\b/i, emoji: '🍋' },
  { test: /\brooh afza\b|\bsharbat\b|\bshake\b|\bjuice\b|\bdrink\b/i, emoji: '🥤' },
  { test: /\bmilk\b|\bcornflakes\b|\bcorn flakes\b|\bchaas\b|\blassi\b/i, emoji: '🥛' },

  // Desserts / sweets
  { test: /\bgulab jamun\b|\bjamun\b|\brash?gulla\b|\bjalebi\b|\bsweet daliya\b|\bhalwa\b|\bkheer\b|\bcustard\b|\bpudding\b|\bice cream\b/i, emoji: '🍮' },

  // Breads & parathas
  { test: /\bsandwich\b|\bcoleslaw\b|\bbread butter\b|\bbread\b|\btoast\b/i, emoji: '🥪' },
  { test: /\bpav bhaji\b|\bpav\b|\bburger\b/i, emoji: '🍔' },
  { test: /\bsamosa\b|\bkachori\b|\bpakora\b/i, emoji: '🥟' },
  { test: /\bparatha\b|\broti\b|\bchapati\b|\bchapatti\b|\bkulcha\b|\bbhature\b|\bpoori\b|\bpuri\b|\bnaan\b/i, emoji: '🫓' },

  // Noodles / pasta / snacks
  { test: /\bpasta\b|\bmacaroni\b|\bnoodles\b|\bchowmein\b|\bmaggi\b/i, emoji: '🍝' },
  { test: /\bchips\b|\bchilli potato\b|\bchili potato\b|\bfries\b|\bfinger\b/i, emoji: '🍟' },
  { test: /\bbiscuit\b|\bcookie\b/i, emoji: '🍪' },
  { test: /\bnamkeen\b/i, emoji: '🥨' },
  { test: /\bpoha\b|\bupma\b|\bdaliya\b|\bbhelpuri\b|\bbhel\b/i, emoji: '🥣' },
  { test: /\bchana chat\b|\bchaat\b|\bchat\b/i, emoji: '🥗' },

  // Fruit
  { test: /\bfruit\b|\bapple\b|\bbanana\b|\bmango\b|\borange\b/i, emoji: '🍎' },

  // Dairy sides & butter / chutney / pickle
  { test: /\bbutter\b/i, emoji: '🧈' },
  { test: /\bcurd\b|\braita\b|\bdahi\b|\byogurt\b/i, emoji: '🥛' },
  { test: /\bpickle\b|\bachar\b|\bachaar\b/i, emoji: '🫙' },
  { test: /\bchutney\b|\bsauce\b/i, emoji: '🌿' },

  // Salads & fresh veggies
  { test: /\bsalad\b/i, emoji: '🥗' },
  { test: /\bbaingan\b|\bbrinjal\b|\beggplant\b/i, emoji: '🍆' },
  { test: /\bshimla mirch\b|\bcapsicum\b/i, emoji: '🫑' },
  { test: /\bmushroom\b/i, emoji: '🍄' },
  { test: /\bkaddu\b|\bpumpkin\b/i, emoji: '🎃' },
  { test: /\baloo\b|\bpotato\b/i, emoji: '🥔' },
  { test: /\bloki\b|\blauki\b|\bmix veg\b|\bseasonal veg\b|\bvegetable\b|\bmanchurian\b|\bkofta\b|\bsoya\b|\bchaap\b|\bnutri\b|\bmatar\b|\bpeas\b|\bgobi\b|\bcabbage\b/i, emoji: '🥘' },

  // Rice
  { test: /\brice\b|\bpulao\b|\bbiryani\b|\bkhichadi\b|\bkhichdi\b/i, emoji: '🍚' },

  // Dals, chana, rajma, kadhi, paneer curries
  { test: /\bdal\b|\bmasoor\b|\bmoong\b|\barhar\b|\brajma\b|\bkadhi\b/i, emoji: '🥣' },
  { test: /\bchana\b|\bchanna\b|\bchole\b|\bpaneer\b|\bcurry\b|\bmasala\b/i, emoji: '🍛' },
];

export const DEFAULT_FOOD_EMOJI = '🍽️';

/**
 * Returns a consistent, deterministic emoji for a given dish name.
 */
export function getFoodEmoji(dishName: string | undefined | null): string {
  if (!dishName || typeof dishName !== 'string') return DEFAULT_FOOD_EMOJI;
  const trimmed = dishName.trim();
  if (!trimmed) return DEFAULT_FOOD_EMOJI;

  for (const rule of EXACT_AND_KEYWORD_RULES) {
    if (rule.test.test(trimmed)) {
      return rule.emoji;
    }
  }
  return DEFAULT_FOOD_EMOJI;
}
