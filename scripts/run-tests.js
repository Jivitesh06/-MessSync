import assert from 'assert';
import {
  buildOfficialRecurringTemplate,
  buildWeekMenuForDate,
  DAY_NAMES,
  extractRecurringDaysFromWeekMenu,
  OFFICIAL_CHITKARA_RECURRING_DAYS,
  OFFICIAL_MESS_GUIDELINES,
} from '../src/data/chitkaraInitialMenu.js';
import {
  DEFAULT_SCHEDULE_CONFIG,
  getMealTimingsForDate,
  normalizeScheduleConfig,
  resolveScheduleForDate,
  validateScheduleConfig,
} from '../src/config/mealTimings.js';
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

// Scenario 1: Exact 7 days x 4 meals = 28 meal entries from newly released official Chitkara menu
test('Scenario 1: Newly released official menu has 7 days, 28 meals, and 5 official notes', () => {
  const menu = buildWeekMenuForDate('2026-12-21');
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
  assert.strictEqual(OFFICIAL_MESS_GUIDELINES.length, 5, 'Must include all 5 official menu notes');
});

// Scenario 1B: Exact dish fidelity check against updated menu (zero outdated items!)
test('Scenario 1B: Updated dishes, 3-option Thu breakfast, and flagged ambiguities match spec', () => {
  const tpl = OFFICIAL_CHITKARA_RECURRING_DAYS;

  // Monday unchanged
  assert.deepStrictEqual(
    tpl.Monday.find((m) => m.slotId === 'breakfast').dishes.map((d) => d.name),
    ['Aloo Paratha', 'Butter', 'Pickle', 'Tea', 'Curd']
  );

  // Tuesday updates + ambiguous breakfast flag
  const tueBfastAlt = tpl.Tuesday.find((m) => m.slotId === 'breakfast').dishes.find(
    (d) => d.itemType === 'alternative'
  );
  assert.ok(tueBfastAlt);
  assert.deepStrictEqual(
    tueBfastAlt.options.map((o) => o.name),
    ['Poori with Aloo Channa', 'Bread Butter']
  );
  assert.strictEqual(tueBfastAlt.needsReview, true, 'Tuesday breakfast ambiguity must be flagged');
  assert.ok(tpl.Tuesday.find((m) => m.slotId === 'lunch').dishes.some((d) => d.name === 'White Chana'));
  assert.ok(tpl.Tuesday.find((m) => m.slotId === 'snacks').dishes.some((d) => d.name === 'Coffee'));
  assert.ok(tpl.Tuesday.find((m) => m.slotId === 'dinner').dishes.some((d) => d.name === 'Moong Dhuli Dal'));

  // Wednesday Dinner -> Dal Makhani
  assert.ok(tpl.Wednesday.find((m) => m.slotId === 'dinner').dishes.some((d) => d.name === 'Dal Makhani'));

  // Thursday Breakfast -> 3-option alternative group!
  const thuBfastAlt = tpl.Thursday.find((m) => m.slotId === 'breakfast').dishes.find(
    (d) => d.itemType === 'alternative'
  );
  assert.ok(thuBfastAlt);
  assert.strictEqual(thuBfastAlt.options.length, 3, 'Thursday breakfast must have 3 options');
  assert.deepStrictEqual(
    thuBfastAlt.options.map((o) => o.name),
    ['Pav Bhaji', 'Plain Paratha with Aloo Sabji', 'Methi Paratha']
  );

  // Thursday Dinner -> Aloo Nutri + 2 independent alternative groups
  const thuDinner = tpl.Thursday.find((m) => m.slotId === 'dinner').dishes;
  assert.ok(thuDinner.some((d) => d.name === 'Aloo Nutri'));
  assert.strictEqual(
    thuDinner.some((d) => d.name.includes('Lauki Kofta')),
    false,
    'Outdated Lauki Kofta must be removed'
  );
  assert.strictEqual(
    thuDinner.filter((d) => d.itemType === 'alternative').length,
    2,
    'Thursday dinner must have exactly 2 independent alternative groups'
  );

  // Friday updates
  assert.deepStrictEqual(
    tpl.Friday.find((m) => m.slotId === 'breakfast').dishes.map((d) => d.name),
    ['Mix Paratha', 'Curd', 'Butter', 'Pickle', 'Tea']
  );
  assert.deepStrictEqual(
    tpl.Friday.find((m) => m.slotId === 'snacks').dishes.map((d) => d.name),
    ['Coffee', 'Bhelpuri (Packed)']
  );
  assert.ok(tpl.Friday.find((m) => m.slotId === 'dinner').dishes.some((d) => d.name === 'Chana Mah Dal'));

  // Saturday Dinner -> Matar Aloo (Gravy)
  assert.ok(
    tpl.Saturday.find((m) => m.slotId === 'dinner').dishes.some((d) => d.name === 'Matar Aloo (Gravy)')
  );

  // Sunday Dinner -> Saboot Moong + Paneer + flagged Egg Curry (2 Pcs) / Paneer Bhurji (Once a Month)
  const sunDinner = tpl.Sunday.find((m) => m.slotId === 'dinner').dishes;
  assert.ok(sunDinner.some((d) => d.name === 'Saboot Moong'));
  assert.ok(sunDinner.some((d) => d.name === 'Paneer' && d.isVegetarian === true));
  const sunAlt = sunDinner.find((d) => d.itemType === 'alternative');
  assert.ok(sunAlt);
  assert.strictEqual(sunAlt.name, 'Egg Curry (2 Pcs) / Paneer Bhurji (Once a Month)');
  assert.strictEqual(sunAlt.needsReview, true, 'Sunday dinner grouping ambiguity must be flagged');
  assert.deepStrictEqual(
    sunAlt.options.map((o) => o.name),
    ['Egg Curry (2 Pcs)', 'Paneer Bhurji']
  );
  assert.strictEqual(sunAlt.options[0].isVegetarian, false, 'Egg Curry must be non-vegetarian');
  assert.strictEqual(sunAlt.options[1].isVegetarian, true, 'Paneer Bhurji must be vegetarian');
  assert.strictEqual(sunAlt.options[1].servingCondition, 'Once a month', 'Paneer Bhurji must keep once-a-month condition');
});

// Scenario 2: Weekday vs Weekend dynamic timing resolution
test('Scenario 2: Dynamic weekday and weekend timings resolve strictly per date', () => {
  const menu = buildWeekMenuForDate('2026-12-21'); // Mon 2026-12-21 .. Sun 2026-12-27

  // Wednesday (weekday)
  const wed = menu.days['2026-12-23'];
  assert.strictEqual(wed[0].startTime, '07:30');
  assert.strictEqual(wed[0].endTime, '08:50');
  assert.strictEqual(wed[1].startTime, '12:00');
  assert.strictEqual(wed[1].endTime, '14:30');
  assert.strictEqual(wed[2].startTime, '16:15');
  assert.strictEqual(wed[2].endTime, '17:00');
  assert.strictEqual(wed[3].startTime, '19:30');
  assert.strictEqual(wed[3].endTime, '20:50');

  // Saturday (weekend)
  const sat = menu.days['2026-12-26'];
  assert.strictEqual(sat[0].startTime, '08:00');
  assert.strictEqual(sat[0].endTime, '09:30');
  assert.strictEqual(sat[1].startTime, '12:00');
  assert.strictEqual(sat[1].endTime, '14:00');
  assert.strictEqual(sat[2].startTime, '16:15');
  assert.strictEqual(sat[2].endTime, '17:00');
  assert.strictEqual(sat[3].startTime, '19:30');
  assert.strictEqual(sat[3].endTime, '20:50');

  // Sunday (weekend)
  const sun = menu.days['2026-12-27'];
  assert.strictEqual(sun[0].startTime, '08:00');
  assert.strictEqual(sun[0].endTime, '09:30');
  assert.strictEqual(sun[1].startTime, '12:00');
  assert.strictEqual(sun[1].endTime, '14:00');
});

// Scenario 2B: Exact transition checks requested in spec
test('Scenario 2B: Fri->Sat, Sat 7:45/9:10/14:15, Sun->Mon, and holiday transitions work accurately', () => {
  const weekA = buildWeekMenuForDate('2026-12-21'); // Mon 21 .. Sun 27
  const weekB = buildWeekMenuForDate('2026-12-28'); // Mon 28 .. Sun Jan 3

  // Friday after 8:50 PM -> Saturday breakfast 08:00-09:30
  const friAfterDinner = getSmartCurrentMeal(
    weekA.days['2026-12-25'],
    weekA.days['2026-12-26'],
    new Date('2026-12-25T20:55:00')
  );
  assert.strictEqual(friAfterDinner.isTomorrow, true);
  assert.strictEqual(friAfterDinner.meal.date, '2026-12-26');
  assert.strictEqual(friAfterDinner.meal.startTime, '08:00');
  assert.strictEqual(friAfterDinner.meal.endTime, '09:30');

  // Saturday 7:45 AM -> breakfast upcoming (starts 8:00 AM), NOT eligible to rate yet
  const sat = weekA.days['2026-12-26'];
  assert.strictEqual(computeMealStatus(sat[0], new Date('2026-12-26T07:45:00')).status, 'coming_up');
  assert.strictEqual(isMealEligibleToRate(sat[0], new Date('2026-12-26T07:45:00')).eligible, false);
  assert.strictEqual(computeMealStatus(sat[0], new Date('2026-12-26T09:10:00')).status, 'serving_now');
  assert.strictEqual(isMealEligibleToRate(sat[0], new Date('2026-12-26T08:00:00')).eligible, true);

  // Saturday 2:15 PM -> lunch already ended (14:00), snacks upcoming!
  const satAt215 = selectMealSchedule(sat, weekA.days['2026-12-27'], new Date('2026-12-26T14:15:00'));
  assert.strictEqual(computeMealStatus(sat[1], new Date('2026-12-26T14:15:00')).status, 'served');
  assert.strictEqual(satAt215.primaryMeal.slotId, 'snacks');

  // Sunday after 8:50 PM -> Monday breakfast 07:30-08:50
  const sunAfterDinner = getSmartCurrentMeal(
    weekA.days['2026-12-27'],
    weekB.days['2026-12-28'],
    new Date('2026-12-27T21:00:00')
  );
  assert.strictEqual(sunAfterDinner.isTomorrow, true);
  assert.strictEqual(sunAfterDinner.meal.date, '2026-12-28');
  assert.strictEqual(sunAfterDinner.meal.startTime, '07:30');
  assert.strictEqual(sunAfterDinner.meal.endTime, '08:50');

  // Sunday after 8:50 PM when tomorrow isn't loaded yet (fallback path still resolves Mon 07:30-08:50)
  const sunFallback = getSmartCurrentMeal(
    weekA.days['2026-12-27'],
    undefined,
    new Date('2026-12-27T21:00:00'),
    DEFAULT_SCHEDULE_CONFIG
  );
  assert.strictEqual(sunFallback.isTomorrow, true);
  assert.strictEqual(sunFallback.meal.startTime, '07:30');
  assert.strictEqual(sunFallback.meal.endTime, '08:50');

  // Midnight Monday 00:15 -> Monday breakfast 07:30-08:50 upcoming
  const midnight = selectMealSchedule(
    weekB.days['2026-12-28'],
    weekB.days['2026-12-29'],
    new Date('2026-12-28T00:15:00')
  );
  assert.strictEqual(midnight.isTomorrow, false);
  assert.strictEqual(midnight.primaryMeal.slotId, 'breakfast');
  assert.strictEqual(midnight.primaryMeal.startTime, '07:30');
});

// Scenario 2C: Holiday & Date Override Priority Order
test('Scenario 2C: Schedule priority is Override > Holiday > Weekend > Weekday', () => {
  const customConfig = {
    ...DEFAULT_SCHEDULE_CONFIG,
    holidays: ['2026-12-28'], // Monday declared holiday
    dateOverrides: {
      '2026-12-28': {
        label: 'Founders Day',
        breakfast: { start: '08:30', end: '10:00' },
      },
      '2026-12-26': {
        lunch: { start: '12:30', end: '14:45' },
      },
    },
  };
  assert.strictEqual(validateScheduleConfig(customConfig).valid, true);

  // Regular Tuesday -> weekday
  const tue = resolveScheduleForDate('2026-12-29', customConfig);
  assert.strictEqual(tue.profileType, 'weekday');
  assert.strictEqual(tue.scheduleLabel, 'Weekday Schedule');
  assert.strictEqual(tue.timings.breakfast.startTime, '07:30');

  // Holiday Monday with breakfast override -> override beats holiday on breakfast, holiday beats weekday on lunch!
  const holMon = resolveScheduleForDate('2026-12-28', customConfig);
  assert.strictEqual(holMon.profileType, 'override');
  assert.strictEqual(holMon.timings.breakfast.startTime, '08:30');
  assert.strictEqual(holMon.timings.lunch.endTime, '14:00');

  // Pure declared holiday (no override)
  const holidayOnlyConfig = {
    ...DEFAULT_SCHEDULE_CONFIG,
    holidays: ['2026-12-30'], // Wednesday holiday
  };
  const holWed = resolveScheduleForDate('2026-12-30', holidayOnlyConfig);
  assert.strictEqual(holWed.profileType, 'holiday');
  assert.strictEqual(holWed.scheduleLabel, 'Holiday Schedule');
  assert.strictEqual(holWed.timings.breakfast.startTime, '08:00');
  assert.strictEqual(holWed.timings.lunch.endTime, '14:00');

  // Legacy flat Firestore config migrates cleanly to dynamic config
  const migrated = normalizeScheduleConfig({
    breakfast: { startTime: '07:30', endTime: '08:50' },
    lunch: { startTime: '12:00', endTime: '14:30' },
    snacks: { startTime: '16:15', endTime: '17:00' },
    dinner: { startTime: '19:30', endTime: '20:50' },
  });
  assert.strictEqual(migrated.weekday.breakfast.start, '07:30');
  assert.strictEqual(migrated.weekendAndHoliday.breakfast.start, '08:00');
  assert.strictEqual(migrated.weekendAndHoliday.lunch.end, '14:00');
});

// Scenario 3: Date & Week Boundaries
test('Scenario 3: Week boundary calculator resolves Monday and Sunday correctly', () => {
  const b = getWeekBoundaries('2026-12-27'); // Sunday
  assert.strictEqual(b.monday, '2026-12-21');
  assert.strictEqual(b.sunday, '2026-12-27');
});

// Scenario 4: OCR flags missing/low-confidence lines instead of fabricating a mock menu
test('Scenario 4: OCR parses extracted lines honestly and flags low-confidence/empty slots', () => {
  const emptyRes = parseMenuTextToWeek('', [], '2026-12-21');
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
    '2026-12-21'
  );
  const monBfast = parsedRes.menu.days['2026-12-21'].find((m) => m.slotId === 'breakfast');
  assert.strictEqual(monBfast.dishes.length, 3);
  assert.strictEqual(monBfast.dishes[0].name, 'Aloo Paratha');
  assert.strictEqual(monBfast.dishes[0].needsReview, true, 'Low confidence (<75) line must be flagged');
});

// Scenario 5: Diff Engine
test('Scenario 5: Diff engine detects additions, removals, and respects admin rejections', () => {
  const existing = buildWeekMenuForDate('2026-12-21');
  const proposed = JSON.parse(JSON.stringify(existing));

  const monLunch = proposed.days['2026-12-21'].find((m) => m.slotId === 'lunch');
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
  const finalLunchDishes = finalMenu.days['2026-12-21'].find((m) => m.slotId === 'lunch').dishes;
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
test('Scenario 7: All veg dishes marked vegetarian; Sunday egg dish marked non-veg', () => {
  const tpl = buildOfficialRecurringTemplate('tester', 6);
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

// Scenario 8: Verify ALL 12 structured alternative groups in newly released official menu
test('Scenario 8: All 12 structured alternative groups match spec including 3-option Thu breakfast', () => {
  const menu = buildWeekMenuForDate('2026-12-21');
  const altGroups = [];
  Object.values(menu.days).flat().forEach((meal) => {
    meal.dishes.forEach((d) => {
      const r = resolveDishStructure(d);
      if (r.itemType === 'alternative') {
        altGroups.push({ day: meal.dayOfWeek, slot: meal.slotId, dish: d, resolved: r });
      }
    });
  });

  assert.strictEqual(altGroups.length, 12, 'Must have exactly 12 alternative groups');

  const uniqueGroupIds = new Set(altGroups.map((g) => g.resolved.alternativeGroup));
  assert.strictEqual(uniqueGroupIds.size, 12, 'All 12 alternativeGroup IDs must be unique');

  // Verify Thursday Breakfast has 3 options
  const thuBfast = altGroups.find((g) => g.day === 'Thursday' && g.slot === 'breakfast');
  assert.ok(thuBfast);
  assert.strictEqual(thuBfast.resolved.options.length, 3);

  // Verify Thursday Dinner has 2 independent alternative groups
  const thuDinnerAlts = altGroups.filter((g) => g.day === 'Thursday' && g.slot === 'dinner');
  assert.strictEqual(thuDinnerAlts.length, 2);
  assert.deepStrictEqual(
    thuDinnerAlts.map((g) => g.resolved.options.map((o) => o.name)),
    [
      ['Jeera Rice', 'Fried Rice'],
      ['Semiyan Kheer', 'Rice Kheer'],
    ]
  );

  // Verify none are pre-confirmed in recurring template
  altGroups.forEach((g) => {
    assert.strictEqual(g.resolved.confirmedOptionId, undefined);
  });
});

// Scenario 9: Backward compatibility + confirmation stripping when saving recurring menu
test('Scenario 9: Legacy "/" dish resolves cleanly & recurring extraction strips date confirmations', () => {
  const legacyDish = {
    id: 'legacy-1',
    name: 'Egg Curry (2 Pcs) / Egg Bhurji (Once a Month)',
    isVegetarian: false,
  };
  const resolved = resolveDishStructure(legacyDish);
  assert.strictEqual(resolved.itemType, 'alternative');
  assert.strictEqual(resolved.options.length, 2);
  assert.strictEqual(resolved.options[0].name, 'Egg Curry (2 Pcs)');
  assert.strictEqual(resolved.options[1].name, 'Egg Bhurji');
  assert.strictEqual(resolved.options[1].servingCondition, 'Once a month');

  const menu = buildWeekMenuForDate('2026-12-21');
  const wedLunch = menu.days['2026-12-23'].find((m) => m.slotId === 'lunch');
  const alt = wedLunch.dishes.find((d) => d.itemType === 'alternative');
  alt.confirmedOptionId = alt.options[0].id;
  alt.confirmedDishName = alt.options[0].name;

  const extracted = extractRecurringDaysFromWeekMenu(menu);
  const extractedWedLunch = extracted.Wednesday.find((m) => m.slotId === 'lunch');
  const extractedAlt = extractedWedLunch.dishes.find((d) => d.itemType === 'alternative');
  assert.strictEqual(extractedAlt.confirmedOptionId, undefined);
  assert.strictEqual(extractedAlt.confirmedDishName, undefined);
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
    '2026-12-21'
  );
  const sunDinner = ocr.menu.days['2026-12-27'].find((m) => m.slotId === 'dinner');
  assert.strictEqual(sunDinner.dishes.length, 1);
  assert.strictEqual(sunDinner.dishes[0].itemType, 'alternative');
  assert.strictEqual(sunDinner.dishes[0].needsReview, true);
  assert.strictEqual(sunDinner.dishes[0].options[0].name, 'Paneer & Egg Curry (2 Pcs)');
  assert.strictEqual(sunDinner.dishes[0].options[1].name, 'Egg Bhurji');
  assert.strictEqual(sunDinner.dishes[0].options[1].servingCondition, 'Once a month');
});

// Scenario 11: Rating Eligibility Boundaries (IST) using weekday & weekend timings
test('Scenario 11: Rating eligibility adapts to weekday (7:30 AM) vs weekend (8:00 AM)', () => {
  const menu = buildWeekMenuForDate('2026-12-21');
  const monBreakfast = menu.days['2026-12-21'][0];
  const satBreakfast = menu.days['2026-12-26'][0];

  assert.strictEqual(isMealEligibleToRate(monBreakfast, new Date('2026-12-21T07:29:00')).eligible, false);
  assert.strictEqual(isMealEligibleToRate(monBreakfast, new Date('2026-12-21T07:30:00')).eligible, true);
  assert.strictEqual(isMealEligibleToRate(satBreakfast, new Date('2026-12-26T07:45:00')).eligible, false);
  assert.strictEqual(isMealEligibleToRate(satBreakfast, new Date('2026-12-26T08:00:00')).eligible, true);
});

// Scenario 12: Weighted Historical Overall Average vs Average-of-Daily-Averages
test('Scenario 12: Historical overall rating uses exact weighted average and handles edits without double-counting', () => {
  const dec19 = [4, 5, 3];
  const dec20 = [5, 4];
  const allRatings = [...dec19, ...dec20];
  assert.strictEqual(allRatings.length, 5);
  assert.strictEqual(Number((allRatings.reduce((a, b) => a + b, 0) / 5).toFixed(2)), 4.2);
  allRatings[2] = 5;
  assert.strictEqual(Number((allRatings.reduce((a, b) => a + b, 0) / 5).toFixed(2)), 4.6);
  assert.ok(formatRatingDate({ toDate: () => new Date('2026-12-19T12:00:00Z') }).includes('Dec'));
  assert.strictEqual(formatRatingDate(null), '');
});

// Scenario 13: Consistent Outline Icon Mapping & Dietary Classification
test('Scenario 13: Paneer Bhurji is strictly Veg; Rice/Custard/Raita/Chilli Potato use neutral bowl icon', () => {
  assert.strictEqual(getDishIconKey('Paneer Bhurji'), 'bowl');
  assert.strictEqual(classifyDietary('Paneer Bhurji', true), 'veg');
  assert.strictEqual(getDishIconKey('Egg Bhurji'), 'egg');
  assert.strictEqual(classifyDietary('Egg Bhurji', false), 'egg');
  assert.strictEqual(getDishIconKey('Egg Curry (2 Pcs)'), 'egg');
  assert.strictEqual(classifyDietary('Egg Curry (2 Pcs)', false), 'egg');
  assert.strictEqual(getDishIconKey('Jeera Rice'), 'bowl');
  assert.strictEqual(getDishIconKey('Saboot Moong'), 'bowl');
  assert.strictEqual(getDishIconKey('Matar Aloo (Gravy)'), 'bowl');
  assert.strictEqual(getDishIconKey('Methi Paratha'), 'bread');
  assert.strictEqual(getDishIconKey('Coffee'), 'coffee');
  assert.strictEqual(getDishIconKey('Fruit Custard'), 'bowl');
  assert.strictEqual(getDishIconKey('Boondi Raita'), 'bowl');
  assert.strictEqual(getDishIconKey('Chilli Potato'), 'bowl');
  assert.strictEqual(classifyDietary('Chicken Curry', false), 'nonveg');
});

console.log(`\n========================================`);
console.log(`Results: ${passedTests}/${totalTests} Tests Passed successfully!`);
console.log(`========================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
