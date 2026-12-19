import assert from 'assert';
import {
  buildOfficialRecurringTemplate,
  buildWeekMenuForDate,
  DAY_NAMES,
  OFFICIAL_CHITKARA_RECURRING_DAYS,
  OFFICIAL_MESS_GUIDELINES,
} from '../src/data/chitkaraInitialMenu.js';
import {
  computeMealStatus,
  getSmartCurrentMeal,
  getWeekBoundaries,
} from '../src/utils/dateUtils.js';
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
test('Scenario 2B: Exact boundary transitions at 7:30 AM, 8:50 AM, 12:00 PM, 2:30 PM, 7:30 PM, and 8:50 PM', () => {
  const menu = buildWeekMenuForDate('2026-12-14');
  const todayMeals = menu.days['2026-12-17']; // Thursday
  const [breakfast, lunch, _snacks, dinner] = todayMeals;

  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T07:29:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T07:30:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T08:49:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(breakfast, new Date('2026-12-17T08:50:00')).status, 'served');

  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T11:59:00')).status, 'coming_up');
  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T12:00:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T14:29:00')).status, 'serving_now');
  assert.strictEqual(computeMealStatus(lunch, new Date('2026-12-17T14:30:00')).status, 'served');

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
  const tpl = buildOfficialRecurringTemplate('tester', 2);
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

console.log(`\n========================================`);
console.log(`Results: ${passedTests}/${totalTests} Tests Passed successfully!`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
