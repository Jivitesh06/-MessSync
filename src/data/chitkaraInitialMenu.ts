import { DEFAULT_CHITKARA_TIMINGS, MealTimingsConfig } from '@/config/mealTimings';
import {
  DayOfWeek,
  Dish,
  MealOccurrence,
  RecurringMenuMeal,
  RecurringMenuTemplate,
  WeekMenu,
} from '@/types/menu';
import { getWeekBoundaries } from '@/utils/dateUtils';

export type ChitkaraTemplateMeal = RecurringMenuMeal & {
  startTime: string;
  endTime: string;
  dishes: (RecurringMenuMeal['dishes'][number] & {
    needsReview?: boolean;
    reviewNote?: string;
  })[];
};

/**
 * Official Mess Menu Guidelines transcribed verbatim from the Chitkara University mess menu board.
 */
export const OFFICIAL_MESS_GUIDELINES: string[] = [
  'Menu is subject to change due to non-availability of items or other unusual circumstances.',
  'Sick meal Khichadi will be provided on the basis of a sick meal slip signed and stamped by the respective hostel warden.',
  'The "/" symbol indicates items that will be served according to availability on alternate weeks.',
  'Paneer dishes and Raita/Curd will be served on a refilling basis.',
];

export const OFFICIAL_MENU_SOURCE = 'Chitkara University mess menu board';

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
 * Authoritative weekly menu transcribed from the Chitkara University mess menu board.
 * Used as the import/seed source for Cloud Firestore (appConfig/recurringMenu).
 * Runtime student views MUST read published data from Firestore (or offline IndexedDB cache),
 * never falling back silently to this constant.
 */
export const OFFICIAL_CHITKARA_RECURRING_DAYS: Record<DayOfWeek, RecurringMenuMeal[]> = {
  Monday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Aloo Paratha', category: 'Breads', isVegetarian: true },
        { name: 'Butter', category: 'Sides', isVegetarian: true },
        { name: 'Pickle', category: 'Sides', isVegetarian: true },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        { name: 'Curd', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Dal Makhani', category: 'Main', isVegetarian: true },
        { name: 'Seasonal Vegetable', category: 'Main', isVegetarian: true },
        { name: 'Boondi Raita', category: 'Sides', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        { name: 'Sandwich', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Chana Dal', category: 'Main', isVegetarian: true },
        { name: 'Mix Veg', category: 'Main', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Jeera Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        { name: 'Suji Halwa', category: 'Dessert', isVegetarian: true },
      ],
    },
  ],
  Tuesday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Poori', category: 'Breads', isVegetarian: true },
        {
          name: 'Aloo Channa / Bread Butter',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Sabut Masoor', category: 'Main', isVegetarian: true },
        { name: 'Chilli Potato', category: 'Main', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        { name: 'Curd', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        { name: 'Cold Coffee', category: 'Beverage', isVegetarian: true },
        {
          name: 'Veg Pasta / Namkeen',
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
        { name: 'White Chana', category: 'Main', isVegetarian: true },
        { name: 'Seasonal Vegetable', category: 'Main', isVegetarian: true },
        { name: 'Pickle', category: 'Sides', isVegetarian: true },
        { name: 'Plain Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
      ],
    },
  ],
  Wednesday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Poha', category: 'Main', isVegetarian: true },
        { name: 'Sweet Daliya', category: 'Main', isVegetarian: true },
        { name: 'Black Chana Chat', category: 'Salad', isVegetarian: true },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        { name: 'Fruit', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Rajma Masala', category: 'Main', isVegetarian: true },
        {
          name: 'Aloo Shimla Mirch / Aloo Baingan Masala',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Raita', category: 'Sides', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        {
          name: 'Stuffed Kulcha / Coleslaw Sandwich',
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
        { name: 'Moong Dhuli Dal', category: 'Main', isVegetarian: true },
        {
          name: 'Variety of Paneer / Paneer Bhurji',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks (refilling basis)',
        },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Jeera Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        { name: 'Gulab Jamun', category: 'Dessert', isVegetarian: true },
      ],
    },
  ],
  Thursday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Pav Bhaji', category: 'Main', isVegetarian: true },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Kadhi Pakora', category: 'Main', isVegetarian: true },
        { name: 'Aloo Jeera', category: 'Main', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        {
          name: 'Biscuits / Veg Macaroni',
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
        { name: 'Dal Arhar', category: 'Main', isVegetarian: true },
        {
          name: 'Lauki Kofta / Veg Manchurian',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        {
          name: 'Jeera Rice / Fried Rice',
          category: 'Rice',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        {
          name: 'Semiyan Kheer / Rice Kheer',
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
        {
          name: 'Plain Paratha / Mix Paratha',
          category: 'Breads',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Aloo Masala', category: 'Main', isVegetarian: true },
        { name: 'Pickle', category: 'Sides', isVegetarian: true },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Black Chana', category: 'Main', isVegetarian: true },
        { name: 'Hara Kaddu', category: 'Main', isVegetarian: true },
        { name: 'Poori', category: 'Breads', isVegetarian: true },
        { name: 'Raita', category: 'Sides', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        {
          name: 'Nimbu Pani / Rooh Afza',
          category: 'Beverage',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Bhelpuri (Packed)', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Sabut Moong', category: 'Main', isVegetarian: true },
        {
          name: 'Matar Mushroom / Soya Chaap Masala',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
      ],
    },
  ],
  Saturday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Matar Kulcha', category: 'Main', isVegetarian: true },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Rajma Masala', category: 'Main', isVegetarian: true },
        { name: 'Aloo Nutri Beans', category: 'Main', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Raita', category: 'Sides', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        { name: 'Samosa', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Mix Dal', category: 'Main', isVegetarian: true },
        { name: 'Matar Aloo', category: 'Main', isVegetarian: true },
        { name: 'Chilli Potato', category: 'Main', isVegetarian: true },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
        { name: 'Fruit Custard', category: 'Dessert', isVegetarian: true },
      ],
    },
  ],
  Sunday: [
    {
      slotId: 'breakfast',
      name: 'Breakfast',
      dishes: [
        { name: 'Poha', category: 'Main', isVegetarian: true },
        {
          name: 'Cornflakes With Milk / Sweet Daliya',
          category: 'Main',
          isVegetarian: true,
          isAlternative: true,
          servingNote: 'Served according to availability on alternate weeks',
        },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        { name: 'Fruit', category: 'Sides', isVegetarian: true },
      ],
    },
    {
      slotId: 'lunch',
      name: 'Lunch',
      dishes: [
        { name: 'Chana Amritsari', category: 'Main', isVegetarian: true },
        { name: 'Bhature', category: 'Breads', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Raita', category: 'Sides', isVegetarian: true },
        { name: 'Green Chutney', category: 'Sides', isVegetarian: true },
        { name: 'Pickle', category: 'Sides', isVegetarian: true },
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
      ],
    },
    {
      slotId: 'snacks',
      name: 'Evening Snacks',
      dishes: [
        { name: 'Tea', category: 'Beverage', isVegetarian: true },
        { name: 'Chips', category: 'Main', isVegetarian: true },
      ],
    },
    {
      slotId: 'dinner',
      name: 'Dinner',
      dishes: [
        { name: 'Chana Mah Dal', category: 'Main', isVegetarian: true },
        {
          name: 'Paneer & Egg Curry (2 Pcs) / Egg Bhurji (Once a Month)',
          category: 'Main',
          isVegetarian: false,
          isSpecial: true,
          isAlternative: true,
          servingNote: 'Alternate week item; Egg Bhurji is served once a month',
        },
        { name: 'Salad', category: 'Salad', isVegetarian: true },
        { name: 'Rice', category: 'Rice', isVegetarian: true },
        { name: 'Wheat Roti', category: 'Breads', isVegetarian: true },
      ],
    },
  ],
};

/**
 * Materializes a full WeekMenu from a published RecurringMenuTemplate + active MealTimingsConfig.
 */
export function materializeWeekFromRecurringTemplate(
  template: RecurringMenuTemplate,
  targetDateStr: string,
  timings: MealTimingsConfig = DEFAULT_CHITKARA_TIMINGS
): WeekMenu {
  const boundaries = getWeekBoundaries(targetDateStr);
  const weekId = `week-${boundaries.monday}`;
  const days: Record<string, MealOccurrence[]> = {};
  const start = new Date(boundaries.monday + 'T12:00:00Z');

  DAY_NAMES.forEach((dayName, idx) => {
    const currentDate = new Date(start);
    currentDate.setUTCDate(start.getUTCDate() + idx);
    const dateStr = currentDate.toISOString().split('T')[0];

    const templateMeals = template.days[dayName] || [];

    days[dateStr] = templateMeals.map((tm) => {
      const mealId = `${dateStr}-${tm.slotId}`;
      const slotTiming = timings[tm.slotId];
      return {
        id: mealId,
        date: dateStr,
        dayOfWeek: dayName,
        slotId: tm.slotId,
        name: slotTiming?.name || tm.name,
        startTime: slotTiming?.startTime || DEFAULT_CHITKARA_TIMINGS[tm.slotId].startTime,
        endTime: slotTiming?.endTime || DEFAULT_CHITKARA_TIMINGS[tm.slotId].endTime,
        dishes: tm.dishes.map((d, dIdx): Dish => ({
          id: `${mealId}-d${dIdx + 1}`,
          name: d.name,
          category: d.category || 'Main',
          isVegetarian: d.isVegetarian,
          ...(d.isSpecial ? { isSpecial: d.isSpecial } : {}),
          ...(d.isAlternative || d.name.includes('/') ? { isAlternative: true } : {}),
          ...(d.servingNote ? { servingNote: d.servingNote } : {}),
        })),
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
        dishes: meal.dishes.map((d) => ({
          name: d.name,
          category: d.category || 'Main',
          isVegetarian: d.isVegetarian,
          ...(d.isSpecial ? { isSpecial: d.isSpecial } : {}),
          ...(d.isAlternative || d.name.includes('/') ? { isAlternative: true } : {}),
          ...(d.servingNote ? { servingNote: d.servingNote } : {}),
        })),
      }));
    } else {
      result[dayName] = [];
    }
  }
  return result;
}

/**
 * Helper strictly for seeding/tests: constructs the RecurringMenuTemplate payload from the official menu board.
 */
export function buildOfficialRecurringTemplate(
  publishedBy: string,
  version: number = 2,
  publishedAt: string = new Date().toISOString()
): RecurringMenuTemplate {
  return {
    id: 'recurringMenu',
    version,
    isPublished: true,
    source: OFFICIAL_MENU_SOURCE,
    publishedAt,
    publishedBy,
    guidelines: OFFICIAL_MESS_GUIDELINES,
    days: OFFICIAL_CHITKARA_RECURRING_DAYS,
  };
}

/**
 * Helper strictly for seeding/tests: generates a WeekMenu for a target date using the official menu board data.
 */
export function buildWeekMenuForDate(
  mondayDateStr: string,
  timings: MealTimingsConfig = DEFAULT_CHITKARA_TIMINGS
): WeekMenu {
  const template = buildOfficialRecurringTemplate('mess-committee@chitkara-import', 2);
  return materializeWeekFromRecurringTemplate(template, mondayDateStr, timings);
}
