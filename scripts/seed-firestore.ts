import fs from 'fs';
import { DEFAULT_CHITKARA_TIMINGS } from '@/config/mealTimings';
import {
  DAY_NAMES,
  OFFICIAL_CHITKARA_RECURRING_DAYS,
  OFFICIAL_MENU_SOURCE,
  OFFICIAL_MESS_GUIDELINES,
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
        if (dish.itemType === 'alternative') {
          if (!dish.alternativeGroup || !Array.isArray(dish.options) || dish.options.length < 2) {
            throw new Error(`Validation failed: invalid alternative group in ${day} ${meal.slotId} (${dish.name}).`);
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
  if (altGroupCount !== 14) {
    throw new Error(`Validation failed: expected 14 alternative groups, got ${altGroupCount}.`);
  }
  return { mealCount, altGroupCount };
}

async function seedFirestore() {
  console.log('Validating exact Chitkara weekly mess menu...');
  const { mealCount, altGroupCount } = validateMenu(OFFICIAL_CHITKARA_RECURRING_DAYS);
  console.log(`Validated all 7 weekdays x 4 meals = ${mealCount} meal entries and ${altGroupCount} independent alternative groups.`);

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

  // 1. Update /appConfig/mealTimings (preserving any existing admin-configured snacks timing)
  console.log('1) Updating /appConfig/mealTimings...');
  let snacksTiming = DEFAULT_CHITKARA_TIMINGS.snacks;
  const existingTimingsRes = await fetch(`${baseUrl}/appConfig/mealTimings`, { headers });
  if (existingTimingsRes.ok) {
    const existingDoc: any = await existingTimingsRes.json();
    const sFields = existingDoc.fields?.snacks?.mapValue?.fields;
    if (sFields?.startTime?.stringValue && sFields?.endTime?.stringValue) {
      snacksTiming = {
        slotId: 'snacks',
        name: sFields.name?.stringValue || 'Evening Tea & Snacks',
        startTime: sFields.startTime.stringValue,
        endTime: sFields.endTime.stringValue,
        isConfigurablePlaceholder: sFields.isConfigurablePlaceholder?.booleanValue ?? true,
        note: sFields.note?.stringValue || 'Configurable in admin panel until official notice is provided',
      };
    }
  }

  const mealTimingsPayload = {
    breakfast: DEFAULT_CHITKARA_TIMINGS.breakfast,
    lunch: DEFAULT_CHITKARA_TIMINGS.lunch,
    snacks: snacksTiming,
    dinner: DEFAULT_CHITKARA_TIMINGS.dinner,
    timezone: 'Asia/Kolkata',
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
  console.log('   OK: /appConfig/mealTimings updated (snacks preserved:', snacksTiming.startTime, '-', snacksTiming.endTime, ')');

  // 2. Publish idempotent recurring menu template at /appConfig/recurringMenu
  console.log('2) Publishing /appConfig/recurringMenu...');
  const version = 3;
  const recurringTemplate = buildOfficialRecurringTemplate(publisher, version, nowIso);
  const recRes = await fetch(`${baseUrl}/appConfig/recurringMenu`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFirestoreValue(recurringTemplate).mapValue.fields }),
  });
  if (!recRes.ok) {
    throw new Error(`Failed to publish recurringMenu: ${recRes.status} ${await recRes.text()}`);
  }
  console.log('   OK: /appConfig/recurringMenu published (version', version, ')');

  // 3. Record deterministic version snapshot at /menuVersions/recurringMenu-v3 (idempotent)
  console.log(`3) Recording /menuVersions/recurringMenu-v${version}...`);
  const currentWeekMonday = '2026-12-14';
  const materializedSample = materializeWeekFromRecurringTemplate(
    recurringTemplate,
    currentWeekMonday,
    mealTimingsPayload
  );
  const versionRecord = {
    id: `recurringMenu-v${version}`,
    weekId: 'recurringMenu',
    version,
    publishedAt: nowIso,
    publishedBy: publisher,
    data: materializedSample,
    changeSummary: `Upgraded all 28 meals with ${altGroupCount} structured alternative groups (OR), special serving conditions, and backward-compatible schema`,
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

  // 4. Write deterministic immutable audit log entry (idempotent docId)
  console.log('4) Recording audit log /auditLogs/migration-structured-alternatives-v3...');
  const auditPayload = {
    action: 'publish_recurring_menu',
    performedBy: publisher,
    timestamp: nowIso,
    targetId: 'appConfig/recurringMenu',
    details: `Migrated authoritative 28-meal recurring weekly menu to v${version} with ${altGroupCount} structured alternative groups (ANY ONE / OR), Sunday Egg Bhurji monthly condition, and zero date-specific confirmations pre-selected. Existing ratings and historical records preserved untouched.`,
  };
  const auditRes = await fetch(`${baseUrl}/auditLogs/migration-structured-alternatives-v3`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFirestoreValue(auditPayload).mapValue.fields }),
  });
  if (!auditRes.ok) {
    throw new Error(`Failed to write audit log: ${auditRes.status} ${await auditRes.text()}`);
  }
  console.log('   OK: /auditLogs/migration-structured-alternatives-v3 saved');

  console.log('\nDone! Authoritative 28-meal Chitkara mess menu is live in Cloud Firestore.');
}

seedFirestore().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
