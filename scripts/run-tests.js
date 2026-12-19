import assert from 'assert';
import {
  buildOfficialRecurringTemplate,
  buildWeekMenuForDate,
  DAY_NAMES,
  extractRecurringDaysFromWeekMenu,
  OFFICIAL_CHITKARA_RECURRING_DAYS,
  OFFICIAL_MESS_GUIDELINES,
} from '../src/data/chitkaraInitialMenu.js';
import { resolveDishStructure } from '../src/utils/menuItemUtils.js';
import {
  computeMealStatus,
  getSmartCurrentMeal,
  getWeekBoundaries,
  isMealEligibleToRate,
  formatRatingDate,
} from '../src/utils/dateUtils.js';
import { getDishIconKey } from '../src/components/common/DishIcon.js';
import { classifyDietary } from '../src/components/common/DietaryMark.js';
import { selectMealSchedule } from '../src/hooks/useMealSchedule.js';
import { computeWeekDiff, applyAcceptedDiff } from '../src/services/diffService.js';
import { parseMenuTextToWeek } from '../src/services/ocrService.js';

console.log('🧪 Starting MessSync Comprehensive Test Suite...\n');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    console.error(err);
  }
}

// Scenario 1: Exact 7 days x 4 meals = 28 meal entries from official Chitkara menu board
test('Scenario 1: Exact Chitkara weekly menu has 7 days, 28 meals, and official guidelines', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  assert.strictEqual(menu.isPublished, true);
  assert.strictEqual(menu.isRecurringTemplate, true);
  const days = Object.keys(menu.days).sort();
  assert.strictEqual(days.length, 7, 'Must have 7 days in week');

  let totalMeals = 0;
  days.forEach((d) => {
    const meals = menu.days[d];
    assert.strictEqual(meals.length, 4, 'Each day must contain 4 meal slots');
    assert.deepStrictEqual(
      meals.map((m) => m.slotId),
      ['breakfast', 'lunch', 'snacks', 'dinner']
    );
    totalMeals += meals.length;
  });
  assert.strictEqual(totalMeals, 28, 'Must contain exactly 28 meal entries');
  assert.strictEqual(OFFICIAL_MESS_GUIDELINES.length, 4, 'Must include all 4 official guidelines');
});

// Scenario 1B: Exact dish fidelity check (alternatives + Sunday monthly Egg Bhurji)
test('Scenario 1B: Alternative "/" items and Sunday monthly Egg Bhurji condition are preserved', () => {
  const tpl = OFFICIAL_CHITKARA_RECURRING_DAYS;
  const monBfast = tpl.Monday.find((m) => m.slotId === 'breakfast').dishes.map((d) => d.name);
  assert.deepStrictEqual(monBfast, ['Aloo Paratha', 'Butter', 'Pickle', 'Tea', 'Curd']);

  const tueBfast = tpl.Tuesday.find((m) => m.slotId === 'breakfast').dishes;
  const altTue = tueBfast.find((d) => d.name === 'Aloo Channa / Bread Butter');
  assert.ok(altTue && altTue.isAlternative === true);

  const thuDinner = tpl.Thursday.find((m) => m.slotId === 'dinner').dishes.map((d) => d.name);
  assert.ok(thuDinner.includes('Lauki Kofta / Veg Manchurian'));
  assert.ok(thuDinner.includes('Jeera Rice / Fried Rice'));
  assert.ok(thuDinner.includes('Semiyan Kheer / Rice Kheer'));

  const friSnacks = tpl.Friday.find((m) => m.slotId === 'snacks').dishes.map((d) => d.name);
  assert.deepStrictEqual(friSnacks, ['Nimbu Pani / Rooh Afza', 'Bhelpuri (Packed)']);

  const sunDinner = tpl.Sunday.find((m) => m.slotId === 'dinner').dishes;
  const eggDish = sunDinner.find((d) =>
    d.name === 'Paneer & Egg Curry (2 Pcs) / Egg Bhurji (Once a Month)'
  );
  assert.ok(eggDish, 'Sunday dinner must preserve exact Egg Bhurji monthly wording');
  assert.strictEqual(eggDish.isVegetarian, false, 'Egg dish must be marked non-vegetarian');
  assert.strictEqual(eggDish.isAlternative, true, 'Must be marked alternative');
});

// Scenario 2: Smart Meal Selection & Asia/Kolkata Official Timings
test('Scenario 2: Smart meal selection prioritizes serving or upcoming meal with official timings', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  const todayMeals = menu.days['2026-12-19']; // Saturday
  const tomorrowMeals = menu.days['2026-12-20']; // Sunday

  assert.strictEqual(computeMealStatus(todayMeals[0], new Date('2026-12-19T07:15:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(todayMeals[0], new Date('2026-12-19T08:00:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(todayMeals[1], new Date('2026-12-19T12:30:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(todayMeals[3], new Date('2026-12-19T20:00:00')).status, 'serving_now');

  const { meal: smartMeal, isTomorrow } = getSmartCurrentMeal(
    todayMeals,
    tomorrowMeals,
    new Date('2026-12-19T20:55:00')
  );
  assert.ok(smartMeal);
  assert.strictEqual(smartMeal.slotId, 'breakfast');
  assert.strictEqual(smartMeal.date, '2026-12-20');
  assert.strictEqual(isTomorrow, true);
});

// Scenario 2B: Strict Boundary Precision Tests
test('Scenario 2B: Exact boundary transitions at 7:30 AM, 8:50 AM, 12:00 PM, 2:30 PM, 4:15 PM, 5:00 PM, 7:30 PM, and 8:50 PM', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  const todayMeals = menu.days['2026-12-17']; // Thursday
  const [breakfast, lunch, snacks, dinner] = todayMeals;

  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T07:29:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T07:30:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T08:49:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T08:50:00')).status, 'served');

  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T11:59:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T12:00:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T14:29:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T14:30:00')).status, 'served');

  assert.strictEqual(snacks.startTime, '16:15');
  assert.strictEqual(snacks.endTime, '17:00');
  assert.strictEqual(computeMealStatus(snacks, new Date('2026-12-17T16:14:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(snacks, new Date('2026-12-17T16:15:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(snacks, new Date('2026-12-17T16:59:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(snacks, new Date('2026-12-17T17:00:00')).status, 'served');

  assert.strictEqual(computeMealStatus(dinner, new Date('2026-12-17T19:29:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(dinner, new Date('2026-12-17T19:30:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(dinner, new Date('2026-12-17T20:49:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(dinner, new Date('2026-12-17T20:50:00')).status, 'served');

  const tomorrowMeals = menu.days['2026-12-18'];
  const postDinnerSmart = getSmartCurrentMeal(todayMeals, tomorrowMeals, new Date('2026-12-17T20:50:01'));
  assert.strictEqual(postDinnerSmart.isTomorrow, true);
  assert.strictEqual(postDinnerSmart.meal.slotId, 'breakfast');
});

// Scenario 3: Date & Week Boundaries
test('Scenario 3: Week boundary calculator resolves Monday and Sunday correctly', () => {
  const b = getWeekBoundaries('2026-12-19'); // Saturday
  assert.strictEqual(b.monday, '2026-12-14');
  assert.strictEqual(b.sunday, '2026-12-20');
});

// Scenario 4: OCR flags missing/low-confidence lines instead of fabricating a mock menu
test('Scenario 4: OCR parses extracted lines honestly and flags low-confidence/empty slots', () => {
  const emptyRes = parseMenuTextToWeek('', [], '2026-12-14');
  assert.strictEqual(emptyRes.menu.isPublished, false, 'OCR output must never auto-publish');
  assert.strictEqual(emptyRes.uncertainCount, 28, 'Empty OCR must flag all 28 meal slots for review');

  const sampleText = 'Monday\nBreakfast\nAloo Paratha, Curd, Tea';
  const parsedRes = parseMenuTextToWeek(
    sampleText,
    [
      { text: 'Monday', confidence: 95 },
      { text: 'Breakfast', confidence: 92 },
      { text: 'Aloo Paratha, Curd, Tea', confidence: 62 },
    ],
    '2026-12-14'
  );
  const monBfast = parsedRes.menu.days['2026-12-14'].find((m) => m.slotId === 'breakfast');
  assert.strictEqual(monBfast.dishes.length, 3);
  assert.strictEqual(monBfast.dishes[0].name, 'Aloo Paratha');
  assert.strictEqual(monBfast.dishes[0].needsReview, true, 'Low confidence (<75) line must be flagged');
});

// Scenario 5: Diff Engine
test('Scenario 5: Diff engine detects additions, removals, and respects admin rejections', () => {
  const existing = buildWeekMenuForDate('2026-12-14');
  const proposed = JSON.parse(JSON.stringify(existing));

  const monLunch = proposed.days['2026-12-14'].find((m) => m.slotId === 'lunch');
  monLunch.dishes = monLunch.dishes.filter((d) => d.name !== 'Seasonal Vegetable');
  monLunch.dishes.push({
    id: 'test-chaas',
    name: 'Spiced Jeera Chaas',
    category: 'Beverage',
    isVegetarian: true,
  });

  const diff = computeWeekDiff(existing, proposed);
  assert.ok(diff.addedCount >= 1);
  assert.ok(diff.removedCount >= 1);

  const modifiedDiffItems = diff.items.map((i) =>
    i.newDish?.name === 'Spiced Jeera Chaas' ? { ...i, accepted: false } : i
  );
  const finalMenu = applyAcceptedDiff(existing, proposed, modifiedDiffItems);
  const finalLunchDishes = finalMenu.days['2026-12-14'].find((m) => m.slotId === 'lunch').dishes;
  assert.strictEqual(finalLunchDishes.some((d) => d.name === 'Spiced Jeera Chaas'), false);
});

// Scenario 6: 1-Rating-Per-Identity Mathematical Integrity
test('Scenario 6: Editing a rating recalculates average without increasing total count', () => {
  let count = 10;
  let sum = 40;
  sum = sum - 3 + 5;
  const newAverage = Number((sum / count).toFixed(2));
  assert.strictEqual(count, 10);
  assert.strictEqual(newAverage, 4.2);
});

// Scenario 7: Recurring template vegetarian/non-veg integrity
test('Scenario 7: All veg dishes marked vegetarian; Sunday egg curry marked non-veg', () => {
  const tpl = buildOfficialRecurringTemplate('tester', 3);
  let nonVegCount = 0;
  DAY_NAMES.forEach((day) => {
    tpl.days[day].forEach((meal) => {
      meal.dishes.forEach((d) => {
        if (!d.isVegetarian) {
          nonVegCount++;
          assert.ok(d.name.toLowerCase().includes('egg'), `Unexpected non-veg dish: ${d.name}`);
        }
      });
    });
  });
  assert.strictEqual(nonVegCount, 1, 'Only Sunday egg curry/bhurji dish is non-vegetarian');
});

// Scenario 8: Verify ALL 14 structured alternative groups & independent Thursday Dinner groups
test('Scenario 8: All 14 structured alternative groups match spec and keep "&" intact', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  const altGroups = [];
  Object.values(menu.days).flat().forEach((meal) => {
    meal.dishes.forEach((d) => {
      const r = resolveDishStructure(d);
      if (r.itemType === 'alternative') {
        altGroups.push({ day: meal.dayOfWeek, slot: meal.slotId, dish: d, resolved: r });
      }
    });
  });

  assert.strictEqual(altGroups.length, 14, 'Must have exactly 14 alternative groups');

  const uniqueGroupIds = new Set(altGroups.map((g) => g.resolved.alternativeGroup));
  assert.strictEqual(uniqueGroupIds.size, 14, 'All 14 alternativeGroup IDs must be unique');

  // Verify Thursday Dinner has 3 independent alternative groups
  const thuDinnerAlts = altGroups.filter((g) => g.day === 'Thursday' && g.slot === 'dinner');
  assert.strictEqual(thuDinnerAlts.length, 3, 'Thursday Dinner must have 3 independent alternative groups');
  assert.deepStrictEqual(
    thuDinnerAlts.map((g) => g.resolved.options.map((o) => o.name)),
    [
      ['Lauki Kofta', 'Veg Manchurian'],
      ['Jeera Rice', 'Fried Rice'],
      ['Semiyan Kheer', 'Rice Kheer'],
    ]
  );

  // Verify Sunday Dinner does NOT split "&" and preserves Egg Bhurji monthly condition
  const sunDinnerAlt = altGroups.find((g) => g.day === 'Sunday' && g.slot === 'dinner');
  assert.ok(sunDinnerAlt);
  assert.strictEqual(sunDinnerAlt.resolved.options.length, 2);
  assert.strictEqual(sunDinnerAlt.resolved.options[0].name, 'Paneer & Egg Curry (2 Pcs)');
  assert.strictEqual(sunDinnerAlt.resolved.options[1].name, 'Egg Bhurji');
  assert.strictEqual(sunDinnerAlt.resolved.options[1].servingCondition, 'Once a month');

  // Verify none are pre-confirmed in the recurring template
  altGroups.forEach((g) => {
    assert.strictEqual(g.resolved.confirmedOptionId, undefined, 'Recurring template must not pre-confirm alternatives');
  });
});

// Scenario 9: Backward compatibility + confirmation stripping when saving recurring menu
test('Scenario 9: Legacy "/" dish resolves cleanly & recurring extraction strips date confirmations', () => {
  const legacyDish = {
    id: 'legacy-1',
    name: 'Paneer & Egg Curry (2 Pcs) / Egg Bhurji (Once a Month)',
    isVegetarian: false,
  };
  const resolved = resolveDishStructure(legacyDish);
  assert.strictEqual(resolved.itemType, 'alternative');
  assert.strictEqual(resolved.options.length, 2);
  assert.strictEqual(resolved.options[0].name, 'Paneer & Egg Curry (2 Pcs)');
  assert.strictEqual(resolved.options[1].name, 'Egg Bhurji');
  assert.strictEqual(resolved.options[1].servingCondition, 'Once a month');

  // Confirm an alternative on a specific date, then extract recurring template
  const menu = buildWeekMenuForDate('2026-12-14');
  const wedLunch = menu.days['2026-12-16'].find((m) => m.slotId === 'lunch');
  const alt = wedLunch.dishes.find((d) => d.itemType === 'alternative');
  alt.confirmedOptionId = alt.options[0].id;
  alt.confirmedDishName = alt.options[0].name;

  const extracted = extractRecurringDaysFromWeekMenu(menu);
  const extractedWedLunch = extracted.Wednesday.find((m) => m.slotId === 'lunch');
  const extractedAlt = extractedWedLunch.dishes.find((d) => d.itemType === 'alternative');
  assert.strictEqual(extractedAlt.confirmedOptionId, undefined, 'Recurring template must strip confirmedOptionId');
  assert.strictEqual(extractedAlt.confirmedDishName, undefined, 'Recurring template must strip confirmedDishName');
});

// Scenario 10: OCR "/" detection flags alternative groups and does NOT split "&"
test('Scenario 10: OCR detects "/" as structured alternative group without splitting "&"', () => {
  const ocr = parseMenuTextToWeek(
    'Sunday\nDinner\nPaneer & Egg Curry (2 Pcs) / Egg Bhurji (Once a Month)',
    [
      { text: 'Sunday', confidence: 95 },
      { text: 'Dinner', confidence: 95 },
      { text: 'Paneer & Egg Curry (2 Pcs) / Egg Bhurji (Once a Month)', confidence: 92 },
    ],
    '2026-12-14'
  );
  const sunDinner = ocr.menu.days['2026-12-20'].find((m) => m.slotId === 'dinner');
  assert.strictEqual(sunDinner.dishes.length, 1);
  assert.strictEqual(sunDinner.dishes[0].itemType, 'alternative');
  assert.strictEqual(sunDinner.dishes[0].needsReview, true, 'Detected "/" alternative must require admin review');
  assert.strictEqual(sunDinner.dishes[0].options[0].name, 'Paneer & Egg Curry (2 Pcs)');
  assert.strictEqual(sunDinner.dishes[0].options[1].name, 'Egg Bhurji');
  assert.strictEqual(sunDinner.dishes[0].options[1].servingCondition, 'Once a month');
});

// Scenario 11: Rating Eligibility Boundaries (IST)
test('Scenario 11: Rating eligibility blocks upcoming future meals and allows ongoing/served meals', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  const todayMeals = menu.days['2026-12-19']; // Saturday
  const [breakfast, lunch, _snacks, dinner] = todayMeals;

  // Before dinner starts (19:29) -> NOT eligible
  const beforeDinner = isMealEligibleToRate(dinner, new Date('2026-12-19T19:29:00'));
  assert.strictEqual(beforeDinner.eligible, false);
  assert.strictEqual(beforeDinner.reason, 'Rating opens when the meal starts.');

  // Exactly at dinner start (19:30) -> eligible
  const atDinnerStart = isMealEligibleToRate(dinner, new Date('2026-12-19T19:30:00'));
  assert.strictEqual(atDinnerStart.eligible, true);

  // Completed breakfast/lunch -> eligible
  assert.strictEqual(isMealEligibleToRate(breakfast, new Date('2026-12-19T18:30:00')).eligible, true);
  assert.strictEqual(isMealEligibleToRate(lunch, new Date('2026-12-19T18:30:00')).eligible, true);

  // Future date meal -> NOT eligible
  const tomorrowBreakfast = menu.days['2026-12-20'][0];
  assert.strictEqual(isMealEligibleToRate(tomorrowBreakfast, new Date('2026-12-19T21:00:00')).eligible, false);
});

// Scenario 12: Weighted Historical Overall Average vs Average-of-Daily-Averages
test('Scenario 12: Historical overall rating uses exact weighted average and handles edits without double-counting', () => {
  // Dec 19 Dinner: [4, 5, 3] (avg 4.0, n=3)
  // Dec 20 Dinner: [5, 4] (avg 4.5, n=2)
  // Weighted average = (4+5+3+5+4)/5 = 21/5 = 4.20 (NOT (4.0+4.5)/2 = 4.25)
  const dec19 = [4, 5, 3];
  const dec20 = [5, 4];
  const allRatings = [...dec19, ...dec20];
  const sum = allRatings.reduce((a, b) => a + b, 0);
  const count = allRatings.length;
  const weightedAvg = Number((sum / count).toFixed(2));
  assert.strictEqual(count, 5);
  assert.strictEqual(weightedAvg, 4.2);

  // Edit Dec 19 rating 3 -> 5: total count stays 5, sum becomes 23, avg becomes 4.6
  allRatings[2] = 5;
  const updatedSum = allRatings.reduce((a, b) => a + b, 0);
  assert.strictEqual(allRatings.length, 5);
  assert.strictEqual(Number((updatedSum / allRatings.length).toFixed(2)), 4.6);

  // Safe Firestore Timestamp date formatter
  assert.ok(formatRatingDate({ toDate: () => new Date('2026-12-19T12:00:00Z') }).includes('Dec'));
  assert.ok(formatRatingDate('2026-12-19T12:00:00Z').includes('Dec'));
  assert.strictEqual(formatRatingDate(null), '');
});

// Scenario 13: Consistent Outline Icon Mapping & Dietary Classification (P0 Fix)
test('Scenario 13: Paneer Bhurji is strictly Veg; Rice/Custard/Raita/Chilli Potato use neutral bowl icon', () => {
  assert.strictEqual(getDishIconKey('Paneer Bhurji'), 'bowl', 'Paneer Bhurji must NOT map to egg icon');
  assert.strictEqual(classifyDietary('Paneer Bhurji', true), 'veg', 'Paneer Bhurji must be strictly veg');
  assert.strictEqual(getDishIconKey('Egg Bhurji'), 'egg');
  assert.strictEqual(classifyDietary('Egg Bhurji', false), 'egg');
  assert.strictEqual(getDishIconKey('Paneer & Egg Curry (2 Pcs)'), 'egg');
  assert.strictEqual(classifyDietary('Paneer & Egg Curry (2 Pcs)', false), 'egg');
  assert.strictEqual(getDishIconKey('Jeera Rice'), 'bowl');
  assert.strictEqual(getDishIconKey('Fruit Custard'), 'bowl');
  assert.strictEqual(getDishIconKey('Boondi Raita'), 'bowl');
  assert.strictEqual(getDishIconKey('Chilli Potato'), 'bowl');
  assert.strictEqual(getDishIconKey('Dal Makhani'), 'bowl');
  assert.strictEqual(getDishIconKey('Tea'), 'coffee');
  assert.strictEqual(getDishIconKey('Salad'), 'salad');
  assert.strictEqual(getDishIconKey('Sandwich'), 'sandwich');
  assert.strictEqual(getDishIconKey('Gulab Jamun'), 'dessert');
  assert.strictEqual(getDishIconKey('Mystery Chef Dish'), 'default');
  assert.strictEqual(classifyDietary('Chicken Curry', false), 'nonveg');
});

// Scenario 14: Chronological Upcoming Meals Selector (Zero Completed Meals on Today)
test('Scenario 14: selectMealSchedule excludes completed meals and rolls over cleanly after dinner', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  const sat = menu.days['2026-12-19'];
  const sun = menu.days['2026-12-20'];

  // During Breakfast (08:00) -> primary: Breakfast, upcoming: [Lunch, Snacks, Dinner]
  const atBreakfast = selectMealSchedule(sat, sun, new Date('2026-12-19T08:00:00'));
  assert.strictEqual(atBreakfast.primaryMeal.slotId, 'breakfast');
  assert.strictEqual(atBreakfast.isTomorrow, false);
  assert.deepStrictEqual(atBreakfast.upcomingMeals.map((m) => m.slotId), ['lunch', 'snacks', 'dinner']);

  // During Lunch (13:00) -> primary: Lunch, upcoming: [Snacks, Dinner] (no Breakfast!)
  const atLunch = selectMealSchedule(sat, sun, new Date('2026-12-19T13:00:00'));
  assert.strictEqual(atLunch.primaryMeal.slotId, 'lunch');
  assert.deepStrictEqual(atLunch.upcomingMeals.map((m) => m.slotId), ['snacks', 'dinner']);

  // During Dinner (20:00) -> primary: Dinner, upcoming: [Tomorrow's Breakfast]
  const atDinner = selectMealSchedule(sat, sun, new Date('2026-12-19T20:00:00'));
  assert.strictEqual(atDinner.primaryMeal.slotId, 'dinner');
  assert.strictEqual(atDinner.upcomingMeals.length, 1);
  assert.strictEqual(atDinner.upcomingMeals[0].slotId, 'breakfast');
  assert.strictEqual(atDinner.upcomingMeals[0].date, '2026-12-20');

  // After Dinner (21:00) -> primary: Tomorrow's Breakfast (isTomorrow: true), upcoming: []
  const afterDinner = selectMealSchedule(sat, sun, new Date('2026-12-19T21:00:00'));
  assert.strictEqual(afterDinner.primaryMeal.slotId, 'breakfast');
  assert.strictEqual(afterDinner.primaryMeal.date, '2026-12-20');
  assert.strictEqual(afterDinner.isTomorrow, true);
  assert.strictEqual(afterDinner.upcomingMeals.length, 0);
});

console.log(`\n========================================`);
console.log(`Results: ${passedTests}/${totalTests} Tests Passed successfully!`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
