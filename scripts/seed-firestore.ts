import fs from 'fs';
import { DEFAULT_SCHEDULE_CONFIG, getMealTimingsForDate } from '@/config/mealTimings';
import {
  DAY_NAMES,
  OFFICIAL_CHITKARA_RECURRING_DAYS,
  OFFICIAL_MENU_EFFECTIVE_FROM,
  buildOfficialRecurringTemplate,
  materializeWeekFromRecurringTemplate,
} from '@/data/chitkaraInitialMenu';

function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function validateMenu(days: typeof OFFICIAL_CHITKARA_RECURRING_DAYS) {
  const expectedSlots = ['breakfast', 'lunch', 'snacks', 'dinner'];
  let mealCount = 0;
  let altGroupCount = 0;
  let reviewFlagCount = 0;
  const altGroupIds = new Set<string>();

  for (const day of DAY_NAMES) {
    const meals = days[day];
    if (!Array.isArray(meals) || meals.length !== 4) {
      throw new Error(`Validation failed: ${day} must have exactly 4 meals.`);
    }
    const slots = meals.map((m) => m.slotId);
    for (const slot of expectedSlots) {
      if (!slots.includes(slot as any)) {
        throw new Error(`Validation failed: ${day} missing slot ${slot}.`);
      }
    }
    for (const meal of meals) {
      if (!meal.dishes || meal.dishes.length === 0) {
        throw new Error(`Validation failed: ${day} ${meal.slotId} has no dishes.`);
      }
      for (const dish of meal.dishes) {
        if (dish.needsReview) reviewFlagCount++;
        if (dish.itemType === 'alternative') {
          if (!dish.alternativeGroup || !Array.isArray(dish.options) || dish.options.length < 2) {
            throw new Error(
              `Validation failed: invalid alternative group in ${day} ${meal.slotId} (${dish.name}).`
            );
          }
          if (altGroupIds.has(dish.alternativeGroup)) {
            throw new Error(`Validation failed: duplicate alternativeGroup id ${dish.alternativeGroup}.`);
          }
          altGroupIds.add(dish.alternativeGroup);
          altGroupCount++;
        }
      }
      mealCount++;
    }
  }
  if (mealCount !== 28) {
    throw new Error(`Validation failed: expected 28 meals, got ${mealCount}.`);
  }
  if (altGroupCount !== 12) {
    throw new Error(`Validation failed: expected 12 alternative groups, got ${altGroupCount}.`);
  }
  return { mealCount, altGroupCount, reviewFlagCount };
}

async function seedFirestore() {
  console.log('Validating newly released Chitkara official mess menu...');
  const { mealCount, altGroupCount, reviewFlagCount } = validateMenu(
    OFFICIAL_CHITKARA_RECURRING_DAYS
  );
  console.log(
    `Validated 7 weekdays x 4 meals = ${mealCount} meal entries, ${altGroupCount} alternative groups (incl. 3-option Thu breakfast), ${reviewFlagCount} flagged ambiguities.`
  );

  const configPath = '/Users/jiviteshgarg/.config/configstore/firebase-tools.json';
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-tools.json not found in configstore. Run firebase login first.');
  }

  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  const token = config.tokens?.access_token;
  if (!token) {
    throw new Error('No access_token found in firebase-tools.json.');
  }

  const projectId = 'messsync-cu';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const nowIso = new Date().toISOString();
  const publisher = 'project-owner-migration (jiviteshgarg30@gmail.com)';

  // 1. Update /appConfig/mealTimings to dynamic day-based schedule (keeping legacy flat weekday keys for older cached clients)
  console.log('1) Updating /appConfig/mealTimings with dynamic weekday + weekend/holiday profiles...');
  const weekdayTimings = getMealTimingsForDate('2026-12-28', DEFAULT_SCHEDULE_CONFIG);
  const mealTimingsPayload = {
    timezone: 'Asia/Kolkata',
    weekday: DEFAULT_SCHEDULE_CONFIG.weekday,
    weekendAndHoliday: DEFAULT_SCHEDULE_CONFIG.weekendAndHoliday,
    holidays: DEFAULT_SCHEDULE_CONFIG.holidays,
    dateOverrides: DEFAULT_SCHEDULE_CONFIG.dateOverrides,
    // Backward-compat flat keys mirrored from weekday profile
    breakfast: weekdayTimings.breakfast,
    lunch: weekdayTimings.lunch,
    snacks: weekdayTimings.snacks,
    dinner: weekdayTimings.dinner,
    updatedAt: nowIso,
    updatedBy: publisher,
  };
  const timingsRes = await fetch(`${baseUrl}/appConfig/mealTimings`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFirestoreValue(mealTimingsPayload).mapValue.fields }),
  });
  if (!timingsRes.ok) {
    throw new Error(`Failed to update mealTimings: ${timingsRes.status} ${await timingsRes.text()}`);
  }
  console.log('   OK: /appConfig/mealTimings updated (weekday + weekendAndHoliday + holidays + dateOverrides)');

  // 2. Publish recurring menu template v4 at /appConfig/recurringMenu
  console.log('2) Publishing /appConfig/recurringMenu (v4)...');
  const version = 4;
  const recurringTemplate = buildOfficialRecurringTemplate(
    publisher,
    version,
    nowIso,
    OFFICIAL_MENU_EFFECTIVE_FROM
  );
  const recRes = await fetch(`${baseUrl}/appConfig/recurringMenu`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFirestoreValue(recurringTemplate).mapValue.fields }),
  });
  if (!recRes.ok) {
    throw new Error(`Failed to publish recurringMenu: ${recRes.status} ${await recRes.text()}`);
  }
  console.log('   OK: /appConfig/recurringMenu published (v4, effectiveFrom:', OFFICIAL_MENU_EFFECTIVE_FROM, ')');

  // 3. Save version snapshot at /menuVersions/recurringMenu-v4 (preserves v2, v3, and week-2026-10-12-v1 untouched!)
  console.log(`3) Recording /menuVersions/recurringMenu-v${version}...`);
  const materializedSample = materializeWeekFromRecurringTemplate(
    recurringTemplate,
    '2026-12-21',
    DEFAULT_SCHEDULE_CONFIG
  );
  const versionRecord = {
    id: `recurringMenu-v${version}`,
    weekId: 'recurringMenu',
    version,
    publishedAt: nowIso,
    publishedBy: publisher,
    data: materializedSample,
    changeSummary: `Dec 2026 official menu update: 28 meals, ${altGroupCount} alternative groups (incl. 3-option Thu breakfast), dynamic weekday vs weekend/holiday timings. ${reviewFlagCount} ambiguous groupings flagged for admin verification.`,
  };
  const verRes = await fetch(`${baseUrl}/menuVersions/recurringMenu-v${version}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFirestoreValue(versionRecord).mapValue.fields }),
  });
  if (!verRes.ok) {
    throw new Error(`Failed to save menuVersions snapshot: ${verRes.status} ${await verRes.text()}`);
  }
  console.log(`   OK: /menuVersions/recurringMenu-v${version} saved`);

  // 4. Write deterministic immutable audit log entry
  const auditId = 'migration-dec2026-official-menu-v4';
  console.log(`4) Recording audit log /auditLogs/${auditId}...`);
  const auditPayload = {
    action: 'publish_recurring_menu',
    performedBy: publisher,
    timestamp: nowIso,
    targetId: 'appConfig/recurringMenu',
    details: `Published Dec 2026 official Chitkara menu (v${version}, effectiveFrom ${OFFICIAL_MENU_EFFECTIVE_FROM}): 28 meals, ${altGroupCount} alternative groups, 5 official notes, and dynamic weekday/weekendAndHoliday timings in appConfig/mealTimings. Flagged ${reviewFlagCount} printed punctuation ambiguities (Tue breakfast, Sun dinner) for admin review. Existing ratings (11 docs) and historical menu versions preserved untouched.`,
  };
  const auditRes = await fetch(`${baseUrl}/auditLogs/${auditId}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFirestoreValue(auditPayload).mapValue.fields }),
  });
  if (!auditRes.ok) {
    throw new Error(`Failed to write audit log: ${auditRes.status} ${await auditRes.text()}`);
  }
  console.log(`   OK: /auditLogs/${auditId} saved`);

  console.log('\nDone! Official Dec 2026 menu & dynamic day-based schedule are live in Cloud Firestore.');
}

seedFirestore().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
