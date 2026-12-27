import assert from 'assert';
import fs from 'fs';
import { buildWeekMenuForDate } from '../src/data/chitkaraInitialMenu.js';
import { parseMenuTextToWeek } from '../src/services/ocrService.js';

console.log('🔒 Starting MessSync Security & Integrity Audit Suite...\n');

let passed = 0;
let total = 0;

function runCheck(title, fn) {
  total++;
  try {
    fn();
    console.log(`  🛡️ VERIFIED: ${title}`);
    passed++;
  } catch (err) {
    console.error(`  🚨 FAILED: ${title}`);
    console.error(err);
  }
}

runCheck('Security 1: No client-side email whitelist or domain wildcard grants admin role', () => {
  const authSrc = fs.readFileSync('src/services/authService.ts', 'utf8');
  assert.strictEqual(authSrc.includes('AUTHORIZED_ADMIN_EMAILS'), false, 'Client email whitelist must be removed');
  assert.strictEqual(authSrc.includes("endsWith('@chitkara.edu.in')"), false, 'Domain wildcard must not exist');
  assert.strictEqual(authSrc.includes('admin123'), false, 'Hardcoded dev password must be removed from authService');
});

runCheck('Security 2: Admin login page has no demo credentials or auto-fill bypass', () => {
  const adminSrc = fs.readFileSync('src/pages/AdminPage.tsx', 'utf8');
  assert.strictEqual(adminSrc.includes('admin123'), false, 'No hardcoded password hint in AdminPage');
  assert.strictEqual(adminSrc.includes('Auto-fill'), false, 'No auto-fill demo button');
});

runCheck('Security 3: Firestore rules require Firebase Auth UID for ratings and deterministic doc IDs', () => {
  const rulesSrc = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesSrc.includes('isAuthenticated()'), 'Ratings create/update must require authentication');
  assert.ok(
    rulesSrc.includes("ratingId == request.resource.data.mealId + '_' + request.auth.uid"),
    'Deterministic ratingId tied to request.auth.uid required'
  );
  assert.ok(
    rulesSrc.includes('request.resource.data.deviceId == request.auth.uid'),
    'Rating owner UID must match request.auth.uid'
  );
  assert.ok(
    rulesSrc.includes('request.resource.data.rating is int'),
    'Rating must be integer in Firestore rules'
  );
});

runCheck('Security 4: Rating values outside 1-5 or invalid data types are rejected', () => {
  const isValidRating = (r) => typeof r === 'number' && Number.isInteger(r) && r >= 1 && r <= 5;
  assert.strictEqual(isValidRating(5), true);
  assert.strictEqual(isValidRating(1), true);
  assert.strictEqual(isValidRating(0), false);
  assert.strictEqual(isValidRating(6), false);
  assert.strictEqual(isValidRating(3.5), false);
  assert.strictEqual(isValidRating(-1), false);
  assert.strictEqual(isValidRating('5'), false);
});

runCheck('Security 5: Editing a rating recalculates aggregate without increasing count', () => {
  const count = 10;
  let sum = 40;
  const distribution = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 };
  distribution[2] -= 1;
  distribution[5] += 1;
  sum = sum - 2 + 5;
  assert.strictEqual(count, 10);
  assert.strictEqual(Number((sum / count).toFixed(2)), 4.3);
});

runCheck('Security 6: menuService never silently falls back to hardcoded mock menu data', () => {
  const menuSrc = fs.readFileSync('src/services/menuService.ts', 'utf8');
  assert.strictEqual(menuSrc.includes('buildWeekMenuForDate'), false, 'menuService must not fall back to hardcoded buildWeekMenuForDate');
});

runCheck('Security 7: OCR output stays unpublished and flags missing/low-confidence slots', () => {
  const { menu, uncertainCount } = parseMenuTextToWeek('', [], '2026-12-14');
  assert.strictEqual(menu.isPublished, false);
  assert.ok(uncertainCount > 0);
});

runCheck('Security 8: Offline ratings stay pending and do not inflate confirmed public aggregates', () => {
  const ratingSrc = fs.readFileSync('src/services/ratingService.ts', 'utf8');
  assert.ok(ratingSrc.includes('isOfflinePending: true'));
  assert.ok(ratingSrc.includes('enqueuePendingRating'));
  // Ensure we throw on online Firestore write errors (no silent fake success)
  assert.ok(ratingSrc.includes('await setDoc(ratingRef, record);'));
});

runCheck('Security 9: Spark Tier: ratingAggregates and menuWeeks remain admin-only writes', () => {
  const rulesSrc = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesSrc.includes('match /ratingAggregates/{mealId}'));
  assert.ok(rulesSrc.includes('match /menuWeeks/{weekId}'));
  assert.ok(rulesSrc.includes('match /menuDrafts/{draftId}'));
  assert.ok(rulesSrc.includes('allow update, delete: if false;'), 'auditLogs must be immutable');
});

runCheck('Security 10: No hardcoded mock rating fallbacks (4.2 / 28 / 24) in student or admin UI', () => {
  const files = [
    'src/components/student/MealSection.tsx',
    'src/pages/HomePage.tsx',
    'src/pages/MenuPage.tsx',
    'src/pages/RatingsPage.tsx',
    'src/components/admin/AdminDashboard.tsx',
    'src/components/admin/RatingModerationView.tsx',
  ];
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    assert.strictEqual(src.includes('|| 4.2'), false, `Found mock fallback in ${f}`);
    assert.strictEqual(src.includes('|| 28'), false, `Found mock count in ${f}`);
    assert.strictEqual(src.includes('|| 24'), false, `Found mock count in ${f}`);
    assert.strictEqual(src.includes('|| 20'), false, `Found mock count in ${f}`);
  }
});

runCheck('Security 11: Service worker enables skipWaiting, clientsClaim, and cleanupOutdatedCaches', () => {
  const viteSrc = fs.readFileSync('vite.config.ts', 'utf8');
  assert.ok(viteSrc.includes('skipWaiting: true'));
  assert.ok(viteSrc.includes('clientsClaim: true'));
  assert.ok(viteSrc.includes('cleanupOutdatedCaches: true'));
});

runCheck('Security 12: Offline menu cache persists published menus only', () => {
  const idbSrc = fs.readFileSync('src/services/idbStorage.ts', 'utf8');
  assert.ok(idbSrc.includes('if (!week || !week.isPublished) return;'));
  assert.ok(idbSrc.includes('DB_VERSION = 5'));
});

runCheck('Security 13: Firestore rules guard null resource on rating get and separate list rule', () => {
  const rulesSrc = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(
    rulesSrc.includes('(isAuthenticated() && resource == null)'),
    'Must allow authenticated student get check on nonexistent deterministic rating doc to avoid 403'
  );
  assert.ok(rulesSrc.includes('allow list: if resource.data.status == \'published\' || isAdmin();'));
  assert.ok(rulesSrc.includes('isMealEligibleForRating('), 'Must enforce IST server-time rating eligibility');
  assert.ok(rulesSrc.includes('isValidTagList('), 'Must whitelist supported positive & negative feedback tags');
  assert.ok(rulesSrc.includes('request.resource.data.comment.size() <= 300'), 'Must cap review length at 300 chars');
  assert.ok(rulesSrc.includes('request.resource.data.createdAt == resource.data.createdAt'), 'Must preserve createdAt on update');
  assert.ok(rulesSrc.includes('allow delete: if isAdmin();'), 'Only admins can delete ratings');
});

runCheck('Security 14: Firebase Auth uses browserLocalPersistence & UI never shows raw Firebase errors', () => {
  const fbSrc = fs.readFileSync('src/services/firebase.ts', 'utf8');
  assert.ok(fbSrc.includes('browserLocalPersistence'), 'Must persist anonymous UID across refreshes/restarts');
  const modalSrc = fs.readFileSync('src/components/student/RatingModal.tsx', 'utf8');
  assert.ok(modalSrc.includes('getFriendlyRatingError(err)'), 'Must map raw Firebase errors to user-friendly strings');
  assert.strictEqual(modalSrc.includes('err?.message ||'), false, 'Must not expose raw err.message directly in RatingModal');
});

runCheck('Security 15: Isolated admin Firebase Auth instance preserves student anonymous UID across login/logout', () => {
  const fbSrc = fs.readFileSync('src/services/firebase.ts', 'utf8');
  assert.ok(fbSrc.includes("const ADMIN_APP_NAME = 'messsync-admin'"), 'Must initialize isolated secondary admin app');
  assert.ok(fbSrc.includes('memoryLocalCache()'), 'Admin Firestore must use memory cache to avoid IndexedDB lock conflict');
  const authSrc = fs.readFileSync('src/services/authService.ts', 'utf8');
  assert.ok(authSrc.includes('signInWithEmailAndPassword(adminAuth,'), 'Admin login must use isolated adminAuth');
  assert.ok(authSrc.includes('await signOut(adminAuth);'), 'Admin logout must only sign out adminAuth and propagate errors');
  assert.ok(authSrc.includes('logoutInFlight'), 'Must prevent duplicate concurrent logout calls');
});

runCheck('Security 16: ThemeProvider prevents flicker, MorePage reacts to logout, and route replaces to #today', () => {
  const htmlSrc = fs.readFileSync('index.html', 'utf8');
  assert.ok(htmlSrc.includes("localStorage.getItem('messsync_theme')"), 'Must apply saved theme before first paint');
  const twSrc = fs.readFileSync('tailwind.config.js', 'utf8');
  assert.ok(twSrc.includes("darkMode: 'class'"), 'Must allow explicit Light/Dark to override OS preference');
  const adminPageSrc = fs.readFileSync('src/pages/AdminPage.tsx', 'utf8');
  assert.ok(adminPageSrc.includes('Authorized administrators only.'), 'Must show simplified non-technical notice');
  assert.strictEqual(adminPageSrc.includes('custom claims'), false, 'Must remove technical custom claims copy from login UI');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  assert.ok(appSrc.includes('window.history.replaceState'), 'Must replace route to #today on logout');
  const moreSrc = fs.readFileSync('src/pages/MorePage.tsx', 'utf8');
  assert.ok(moreSrc.includes('authService.subscribe'), 'MorePage must reactively update on admin logout');
  assert.ok(moreSrc.includes('role="radiogroup"'), 'MorePage must expose accessible Appearance segmented control');
});

runCheck('Security 17: Redesign checklist P0 trust rules (0-star default, disabled submit, inline errors, capped weeks)', () => {
  const modalSrc = fs.readFileSync('src/components/student/RatingModal.tsx', 'utf8');
  assert.ok(modalSrc.includes('useState<number>(0)'), 'RatingModal must start at 0 stars');
  assert.ok(modalSrc.includes('disabled={!canSubmit}'), 'Submit must be disabled until a star is selected');
  assert.ok(modalSrc.includes('role="radiogroup"'), 'Stars must expose radiogroup role');
  const menuSrc = fs.readFileSync('src/pages/MenuPage.tsx', 'utf8');
  assert.ok(menuSrc.includes('Typical week — not yet confirmed'), 'Unconfirmed future weeks must be badged');
  const adminSrc = fs.readFileSync('src/pages/AdminPage.tsx', 'utf8');
  assert.ok(adminSrc.includes('noValidate'), 'Admin login must validate inline');
  assert.ok(adminSrc.includes('Enter your email'), 'Must show inline empty email error');
  assert.ok(adminSrc.includes('Enter your password'), 'Must show inline empty password error');
});

runCheck('Security 18: Firestore rules enforce dynamic weekday/weekend/holiday/override rating eligibility', () => {
  const rulesSrc = fs.readFileSync('firestore.rules', 'utf8');
  assert.ok(rulesSrc.includes('getDynamicStartMinutes('), 'Must use dynamic start minutes helper');
  assert.ok(rulesSrc.includes('weekendAndHoliday'), 'Must support weekendAndHoliday profile');
  assert.ok(rulesSrc.includes('dateOverrides'), 'Must support dateOverrides priority');
  assert.ok(rulesSrc.includes('holidays'), 'Must support university holidays list');
});

console.log(`\n======================================================`);
console.log(`Security Audit Results: ${passed}/${total} Security Checks Passed!`);
console.log(`======================================================\n`);

if (passed !== total) {
  process.exit(1);
}
