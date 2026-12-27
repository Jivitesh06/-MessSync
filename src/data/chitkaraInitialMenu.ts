import {
  DEFAULT_SCHEDULE_CONFIG,
  DynamicMealScheduleConfig,
  MealTimingsConfig,
  getMealTimingsForDate,
  isDynamicScheduleConfig,
} from '@/config/mealTimings';
import {
  DayOfWeek,
  Dish,
  MealOccurrence,
  RecurringMenuMeal,
  RecurringMenuTemplate,
  WeekMenu,
} from '@/types/menu';
import { getWeekBoundaries } from '@/utils/dateUtils';
import { resolveDishStructure } from '@/utils/menuItemUtils';

export type ChitkaraTemplateMeal = RecurringMenuMeal & {
  startTime: string;
  endTime: string;
  dishes: (RecurringMenuMeal['dishes'][number] & {
    needsReview?: boolean;
    reviewNote?: string;
  })[];
};

/**
 * Official Mess Menu Notes transcribed from the newly released Chitkara University mess menu.
 */
export const OFFICIAL_MESS_GUIDELINES: string[] = [
  'Vegetables may change according to seasonal availability.',
  'Menu items may change due to non-availability or unusual circumstances.',
  'Sick meal Khichadi is available based on a sick meal slip signed and stamped by the respective hostel warden.',
  'Alternative dishes ("/") are served according to availability on alternate weeks.',
  'Paneer dishes and Raita/Curd are served on a refilling basis.',
];

export const OFFICIAL_MENU_SOURCE = 'Chitkara University official mess menu (December 2026)';
export const OFFICIAL_MENU_EFFECTIVE_FROM = '2026-12-27';

export const DAY_NAMES: readonly DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/**
 * Authoritative 28-meal weekly menu (newly released Chitkara University official mess menu).
 * Includes all 12 independent alternative groups (including the 3-option Thursday Breakfast group).
 * Ambiguous printed punctuation (Tuesday Breakfast, Sunday Dinner) is explicitly flagged with
 * `needsReview: true` and `reviewNote` for administrator verification.
 * Used strictly as the import/seed source for Cloud Firestore (`appConfig/recurringMenu`).
 */
export const OFFICIAL_CHITKARA_RECURRING_DAYS: Record<DayOfWeek, RecurringMenuMeal[]> = {
  Monday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Aloo Paratha', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Butter', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Pickle', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Curd', itemType: 'regular', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Dal Makhani', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Seasonal Vegetable', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Boondi Raita', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Sandwich', itemType: 'regular', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Chana Dal', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Mix Veg', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Jeera Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Suji Halwa', itemType: 'regular', category: 'Dessert', isVegetarian: true },
      ],
    },
  ],
  Tuesday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        {
          name: 'Poori with Aloo Channa / Bread Butter',
          itemType: 'alternative',
          alternativeGroup: 'tue-breakfast-alt-1',
          options: [
            { id: 'tue-breakfast-alt-1-opt-1', name: 'Poori with Aloo Channa', isVegetarian: true },
            { id: 'tue-breakfast-alt-1-opt-2', name: 'Bread Butter', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
          needsReview: true,
          reviewNote:
            'Verify printed grouping: whether "Poori with Aloo Channa" is the full alternative to "Bread Butter" or whether Poori is served every week.',
        },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'White Chana', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Chilli Potato', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Curd', itemType: 'regular', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Coffee', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        {
          name: 'Veg Pasta / Namkeen',
          itemType: 'alternative',
          alternativeGroup: 'tue-snacks-alt-1',
          options: [
            { id: 'tue-snacks-alt-1-opt-1', name: 'Veg Pasta', isVegetarian: true },
            { id: 'tue-snacks-alt-1-opt-2', name: 'Namkeen', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Moong Dhuli Dal', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Seasonal Vegetable', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Pickle', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Plain Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
      ],
    },
  ],
  Wednesday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Poha', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Sweet Daliya', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Black Chana Chat', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Fruit', itemType: 'regular', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Rajma Masala', itemType: 'regular', category: 'Main', isVegetarian: true },
        {
          name: 'Aloo Shimla Mirch / Aloo Baingan Masala',
          itemType: 'alternative',
          alternativeGroup: 'wed-lunch-alt-1',
          options: [
            { id: 'wed-lunch-alt-1-opt-1', name: 'Aloo Shimla Mirch', isVegetarian: true },
            { id: 'wed-lunch-alt-1-opt-2', name: 'Aloo Baingan Masala', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Raita', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        {
          name: 'Stuffed Kulcha / Coleslaw Sandwich',
          itemType: 'alternative',
          alternativeGroup: 'wed-snacks-alt-1',
          options: [
            { id: 'wed-snacks-alt-1-opt-1', name: 'Stuffed Kulcha', isVegetarian: true },
            { id: 'wed-snacks-alt-1-opt-2', name: 'Coleslaw Sandwich', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Dal Makhani', itemType: 'regular', category: 'Main', isVegetarian: true },
        {
          name: 'Variety of Paneer / Paneer Bhurji',
          itemType: 'alternative',
          alternativeGroup: 'wed-dinner-alt-1',
          options: [
            { id: 'wed-dinner-alt-1-opt-1', name: 'Variety of Paneer', isVegetarian: true },
            { id: 'wed-dinner-alt-1-opt-2', name: 'Paneer Bhurji', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability (refilling basis)',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks (refilling basis)',
        },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Jeera Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Gulab Jamun', itemType: 'regular', category: 'Dessert', isVegetarian: true },
      ],
    },
  ],
  Thursday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        {
          name: 'Pav Bhaji / Plain Paratha with Aloo Sabji / Methi Paratha',
          itemType: 'alternative',
          alternativeGroup: 'thu-breakfast-alt-1',
          options: [
            { id: 'thu-breakfast-alt-1-opt-1', name: 'Pav Bhaji', isVegetarian: true },
            {
              id: 'thu-breakfast-alt-1-opt-2',
              name: 'Plain Paratha with Aloo Sabji',
              isVegetarian: true,
            },
            { id: 'thu-breakfast-alt-1-opt-3', name: 'Methi Paratha', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Kadhi Pakora', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Aloo Jeera', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        {
          name: 'Biscuits / Veg Macaroni',
          itemType: 'alternative',
          alternativeGroup: 'thu-snacks-alt-1',
          options: [
            { id: 'thu-snacks-alt-1-opt-1', name: 'Biscuits', isVegetarian: true },
            { id: 'thu-snacks-alt-1-opt-2', name: 'Veg Macaroni', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Dal Arhar', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Aloo Nutri', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        {
          name: 'Jeera Rice / Fried Rice',
          itemType: 'alternative',
          alternativeGroup: 'thu-dinner-alt-1',
          options: [
            { id: 'thu-dinner-alt-1-opt-1', name: 'Jeera Rice', isVegetarian: true },
            { id: 'thu-dinner-alt-1-opt-2', name: 'Fried Rice', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Rice',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        {
          name: 'Semiyan Kheer / Rice Kheer',
          itemType: 'alternative',
          alternativeGroup: 'thu-dinner-alt-2',
          options: [
            { id: 'thu-dinner-alt-2-opt-1', name: 'Semiyan Kheer', isVegetarian: true },
            { id: 'thu-dinner-alt-2-opt-2', name: 'Rice Kheer', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Dessert',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
      ],
    },
  ],
  Friday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Mix Paratha', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Curd', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Butter', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Pickle', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Black Chana', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Hara Kaddu', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Poori', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Raita', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Coffee', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Bhelpuri (Packed)', itemType: 'regular', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Chana Mah Dal', itemType: 'regular', category: 'Main', isVegetarian: true },
        {
          name: 'Matar Mushroom / Soya Chaap Masala',
          itemType: 'alternative',
          alternativeGroup: 'fri-dinner-alt-1',
          options: [
            { id: 'fri-dinner-alt-1-opt-1', name: 'Matar Mushroom', isVegetarian: true },
            { id: 'fri-dinner-alt-1-opt-2', name: 'Soya Chaap Masala', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
      ],
    },
  ],
  Saturday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Matar Kulcha', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Rajma Masala', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Aloo Nutri Beans', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Raita', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Samosa', itemType: 'regular', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Mix Dal', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Matar Aloo (Gravy)', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Chilli Potato', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Fruit Custard', itemType: 'regular', category: 'Dessert', isVegetarian: true },
      ],
    },
  ],
  Sunday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Poha', itemType: 'regular', category: 'Main', isVegetarian: true },
        {
          name: 'Cornflakes with Milk / Sweet Daliya',
          itemType: 'alternative',
          alternativeGroup: 'sun-breakfast-alt-1',
          options: [
            { id: 'sun-breakfast-alt-1-opt-1', name: 'Cornflakes with Milk', isVegetarian: true },
            { id: 'sun-breakfast-alt-1-opt-2', name: 'Sweet Daliya', isVegetarian: true },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Fruit', itemType: 'regular', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Chana Amritsari', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Bhature', itemType: 'regular', category: 'Breads', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Raita', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Green Chutney', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Pickle', itemType: 'regular', category: 'Sides', isVegetarian: true },
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Tea & Snacks',
      dishes: [
        { name: 'Tea', itemType: 'regular', category: 'Beverage', isVegetarian: true },
        { name: 'Chips', itemType: 'regular', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Saboot Moong', itemType: 'regular', category: 'Main', isVegetarian: true },
        { name: 'Paneer', itemType: 'regular', category: 'Main', isVegetarian: true },
        {
          name: 'Egg Curry (2 Pcs) / Paneer Bhurji (Once a Month)',
          itemType: 'alternative',
          alternativeGroup: 'sun-dinner-alt-1',
          options: [
            {
              id: 'sun-dinner-alt-1-opt-1',
              name: 'Egg Curry (2 Pcs)',
              isVegetarian: false,
            },
            {
              id: 'sun-dinner-alt-1-opt-2',
              name: 'Paneer Bhurji',
              isVegetarian: true,
              servingCondition: 'Once a month',
            },
          ],
          servingCondition: 'Alternate weeks · Subject to availability',
          category: 'Main',
          isVegetarian: false,
          isSpecial: true,
          isAlternative: true,
          servingNote: 'Alternate week item; Paneer Bhurji is served once a month',
          needsReview: true,
          reviewNote:
            'Verify printed punctuation: confirm whether "Paneer" is served separately alongside the Egg Curry / Paneer Bhurji (Once a Month) alternative group.',
        },
        { name: 'Salad', itemType: 'regular', category: 'Salad', isVegetarian: true },
        { name: 'Rice', itemType: 'regular', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', itemType: 'regular', category: 'Breads', isVegetarian: true },
      ],
    },
  ],
};

/**
 * Materializes a full WeekMenu from a published RecurringMenuTemplate + dynamic schedule config.
 * Every individual date receives its own date-specific timings (weekday vs weekend vs holiday vs override).
 */
export function materializeWeekFromRecurringTemplate(
  template: RecurringMenuTemplate,
  targetDateStr: string,
  scheduleOrTimings: DynamicMealScheduleConfig | MealTimingsConfig = DEFAULT_SCHEDULE_CONFIG
): WeekMenu {
  const boundaries = getWeekBoundaries(targetDateStr);
  const weekId = `week-${boundaries.monday}`;
  const days: Record<string, MealOccurrence[]> = {};
  const start = new Date(boundaries.monday + 'T12:00:00Z');

  DAY_NAMES.forEach((dayName, idx) => {
    const currentDate = new Date(start);
    currentDate.setUTCDate(start.getUTCDate() + idx);
    const dateStr = currentDate.toISOString().split('T')[0];

    const dayTimings: MealTimingsConfig = isDynamicScheduleConfig(scheduleOrTimings)
      ? getMealTimingsForDate(dateStr, scheduleOrTimings)
      : scheduleOrTimings;
    const fallbackTimings = getMealTimingsForDate(dateStr, DEFAULT_SCHEDULE_CONFIG);

    const templateMeals = template.days[dayName] || [];

    days[dateStr] = templateMeals.map((tm) => {
      const mealId = `${dateStr}-${tm.slotId}`;
      const slotTiming = dayTimings[tm.slotId];
      return {
        id: mealId,
        date: dateStr,
        dayOfWeek: dayName,
        slotId: tm.slotId,
        name: slotTiming?.name || tm.name,
        startTime: slotTiming?.startTime || fallbackTimings[tm.slotId].startTime,
        endTime: slotTiming?.endTime || fallbackTimings[tm.slotId].endTime,
        dishes: tm.dishes.map((d, dIdx): Dish => {
          const baseDish: Dish = {
            id: `${mealId}-d${dIdx + 1}`,
            name: d.name,
            itemType: d.itemType,
            alternativeGroup: d.alternativeGroup,
            options: d.options,
            servingCondition: d.servingCondition,
            category: d.category || 'Main',
            isVegetarian: d.isVegetarian,
            ...(d.isSpecial ? { isSpecial: d.isSpecial } : {}),
            ...(d.isAlternative ? { isAlternative: d.isAlternative } : {}),
            ...(d.servingNote ? { servingNote: d.servingNote } : {}),
            ...(d.needsReview ? { needsReview: d.needsReview } : {}),
            ...(d.reviewNote ? { reviewNote: d.reviewNote } : {}),
          };
          const resolved = resolveDishStructure(baseDish);
          return {
            ...baseDish,
            itemType: resolved.itemType,
            ...(resolved.alternativeGroup ? { alternativeGroup: resolved.alternativeGroup } : {}),
            ...(resolved.options.length > 0 ? { options: resolved.options } : {}),
            ...(resolved.itemType === 'alternative' ? { isAlternative: true } : {}),
            ...(resolved.servingCondition ? { servingCondition: resolved.servingCondition } : {}),
          };
        }),
        publishedVersion: template.version,
        updatedAt: template.publishedAt,
      };
    });
  });

  return {
    id: weekId,
    startDate: boundaries.monday,
    endDate: boundaries.sunday,
    label: boundaries.label,
    isPublished: template.isPublished,
    isRecurringTemplate: true,
    source: template.source,
    publishedAt: template.publishedAt,
    publishedBy: template.publishedBy,
    version: template.version,
    guidelines: template.guidelines || OFFICIAL_MESS_GUIDELINES,
    days,
  };
}

/**
 * Extracts a RecurringMenuTemplate day map from a WeekMenu object.
 * Deliberately strips date-specific `confirmedOptionId` / `confirmedDishName`
 * so recurring menus ALWAYS remain unconfirmed until an admin confirms a specific date.
 */
export function extractRecurringDaysFromWeekMenu(
  weekMenu: WeekMenu
): Record<DayOfWeek, RecurringMenuMeal[]> {
  const result = {} as Record<DayOfWeek, RecurringMenuMeal[]>;
  for (const dayName of DAY_NAMES) {
    const entry = Object.values(weekMenu.days).find(
      (meals) => meals.length > 0 && meals[0].dayOfWeek === dayName
    );
    if (entry) {
      result[dayName] = entry.map((meal) => ({
        slotId: meal.slotId as RecurringMenuMeal['slotId'],
        name: meal.name,
        dishes: meal.dishes.map((d) => {
          const resolved = resolveDishStructure(d);
          return {
            name: d.name,
            itemType: resolved.itemType,
            ...(resolved.alternativeGroup ? { alternativeGroup: resolved.alternativeGroup } : {}),
            ...(resolved.options.length > 0 ? { options: resolved.options } : {}),
            ...(resolved.servingCondition ? { servingCondition: resolved.servingCondition } : {}),
            category: d.category || 'Main',
            isVegetarian: d.isVegetarian,
            ...(d.isSpecial ? { isSpecial: d.isSpecial } : {}),
            ...(resolved.itemType === 'alternative' ? { isAlternative: true } : {}),
            ...(d.servingNote ? { servingNote: d.servingNote } : {}),
            ...(d.needsReview ? { needsReview: d.needsReview } : {}),
            ...(d.reviewNote ? { reviewNote: d.reviewNote } : {}),
          };
        }),
      }));
    } else {
      result[dayName] = [];
    }
  }
  return result;
}

/**
 * Helper strictly for seeding/tests: constructs the RecurringMenuTemplate payload from the official menu.
 */
export function buildOfficialRecurringTemplate(
  publishedBy: string,
  version: number = 6,
  publishedAt: string = new Date().toISOString(),
  effectiveFrom: string = OFFICIAL_MENU_EFFECTIVE_FROM
): RecurringMenuTemplate {
  return {
    id: 'recurringMenu',
    version,
    isPublished: true,
    source: OFFICIAL_MENU_SOURCE,
    effectiveFrom,
    publishedAt,
    publishedBy,
    guidelines: OFFICIAL_MESS_GUIDELINES,
    days: OFFICIAL_CHITKARA_RECURRING_DAYS,
  };
}

/**
 * Helper strictly for seeding/tests: generates a WeekMenu for a target date using dynamic date-based timings.
 */
export function buildWeekMenuForDate(
  mondayDateStr: string,
  scheduleOrTimings: DynamicMealScheduleConfig | MealTimingsConfig = DEFAULT_SCHEDULE_CONFIG
): WeekMenu {
  const template = buildOfficialRecurringTemplate('mess-committee@chitkara-import', 6);
  return materializeWeekFromRecurringTemplate(template, mondayDateStr, scheduleOrTimings);
}
