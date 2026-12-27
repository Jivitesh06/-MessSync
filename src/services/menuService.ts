import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  addDoc,
  Unsubscribe,
} from 'firebase/firestore';
import { db, adminDb, isFirebaseConfigured } from './firebase';
import { idbStorage } from './idbStorage';
import { WeekMenu, MenuDraft, MenuVersion, RecurringMenuTemplate } from '@/types/menu';
import {
  extractRecurringDaysFromWeekMenu,
  materializeWeekFromRecurringTemplate,
  OFFICIAL_MESS_GUIDELINES,
  OFFICIAL_MENU_SOURCE,
} from '@/data/chitkaraInitialMenu';
import { getWeekBoundaries } from '@/utils/dateUtils';
import { mealTimingService, normalizeWeekMenuTimings } from './mealTimingService';

// In-memory event bus for local reactive updates
type MenuListener = (menu: WeekMenu | null) => void;
const localListeners = new Map<string, Set<MenuListener>>();

function notifyLocalListeners(weekId: string, menu: WeekMenu | null) {
  const set = localListeners.get(weekId);
  if (set) {
    set.forEach((fn) => fn(menu));
  }
}

export const menuService = {
  /**
   * Retrieves published week menu for a given date.
   * Source of truth priority:
   *   1. Firestore date-specific week override: menuWeeks/week-{monday}
   *   2. Firestore published recurring template: appConfig/recurringMenu
   *   3. Offline fallback ONLY on network error: IndexedDB last genuinely published menu / recurring template
   *   4. Otherwise returns null (UI displays "No menu published yet.") — NEVER hardcoded mock data.
   */
  async getWeekMenu(targetDateStr: string): Promise<WeekMenu | null> {
    const { monday } = getWeekBoundaries(targetDateStr);
    const weekId = `week-${monday}`;
    const schedule = mealTimingService.getCurrentSchedule();

    // 1. Live Firestore lookup
    if (db && isFirebaseConfigured()) {
      try {
        const weekSnap = await getDoc(doc(db, 'menuWeeks', weekId));
        if (weekSnap.exists()) {
          const remoteMenu = weekSnap.data() as WeekMenu;
          if (remoteMenu.isPublished) {
            const normalized = normalizeWeekMenuTimings(remoteMenu, schedule);
            await idbStorage.saveWeekMenu(normalized);
            return normalized;
          }
        }

        // No date-specific override; check published recurring weekly menu template
        const recSnap = await getDoc(doc(db, 'appConfig', 'recurringMenu'));
        if (recSnap.exists()) {
          const template = recSnap.data() as RecurringMenuTemplate;
          if (template.isPublished && template.days) {
            await idbStorage.saveRecurringTemplate(template);
            const materialized = materializeWeekFromRecurringTemplate(template, monday, schedule);
            await idbStorage.saveWeekMenu(materialized);
            return materialized;
          }
        }

        // Firestore responded cleanly and nothing is published yet
        return null;
      } catch (err) {
        console.warn('[menuService] Firestore fetch failed, checking offline cache:', err);
      }
    }

    // 2. Offline fallback: genuinely published cached week or cached recurring template
    const cached = await idbStorage.getWeekMenu(weekId);
    if (cached && cached.isPublished) {
      return normalizeWeekMenuTimings(cached, schedule);
    }

    const cachedTemplate = await idbStorage.getRecurringTemplate();
    if (cachedTemplate && cachedTemplate.isPublished && cachedTemplate.days) {
      return materializeWeekFromRecurringTemplate(cachedTemplate, monday, schedule);
    }

    return null;
  },

  /**
   * Real-time subscription to a week's published menu.
   * Watches both date-specific overrides (menuWeeks/{weekId}) and the recurring template (appConfig/recurringMenu).
   */
  subscribeToWeekMenu(
    targetDateStr: string,
    callback: (menu: WeekMenu | null) => void
  ): Unsubscribe {
    const { monday } = getWeekBoundaries(targetDateStr);
    const weekId = `week-${monday}`;

    if (!localListeners.has(weekId)) {
      localListeners.set(weekId, new Set());
    }
    localListeners.get(weekId)!.add(callback);

    let weekDocData: WeekMenu | null = null;
    let recurringData: RecurringMenuTemplate | null = null;
    let weekResolved = false;
    let recurringResolved = false;

    const emitBest = () => {
      const schedule = mealTimingService.getCurrentSchedule();
      if (weekDocData && weekDocData.isPublished) {
        const normalized = normalizeWeekMenuTimings(weekDocData, schedule);
        idbStorage.saveWeekMenu(normalized);
        callback(normalized);
        return;
      }
      if (recurringData && recurringData.isPublished && recurringData.days) {
        idbStorage.saveRecurringTemplate(recurringData);
        const materialized = materializeWeekFromRecurringTemplate(recurringData, monday, schedule);
        idbStorage.saveWeekMenu(materialized);
        callback(materialized);
        return;
      }
      if (weekResolved && recurringResolved) {
        callback(null);
      }
    };

    let unsubWeek: Unsubscribe | null = null;
    let unsubRec: Unsubscribe | null = null;

    if (db && isFirebaseConfigured()) {
      try {
        unsubWeek = onSnapshot(
          doc(db, 'menuWeeks', weekId),
          (snap) => {
            weekResolved = true;
            if (snap.exists()) {
              const data = snap.data() as WeekMenu;
              weekDocData = data.isPublished ? data : null;
            } else {
              weekDocData = null;
            }
            emitBest();
          },
          (err) => {
            console.warn('[menuService] week onSnapshot error:', err);
          }
        );

        unsubRec = onSnapshot(
          doc(db, 'appConfig', 'recurringMenu'),
          (snap) => {
            recurringResolved = true;
            if (snap.exists()) {
              const tpl = snap.data() as RecurringMenuTemplate;
              recurringData = tpl.isPublished ? tpl : null;
            } else {
              recurringData = null;
            }
            emitBest();
          },
          (err) => {
            console.warn('[menuService] recurringMenu onSnapshot error:', err);
          }
        );
      } catch (err) {
        console.warn('[menuService] Failed to attach Firestore listeners:', err);
      }
    }

    return () => {
      localListeners.get(weekId)?.delete(callback);
      if (unsubWeek) unsubWeek();
      if (unsubRec) unsubRec();
    };
  },

  /**
   * Publishes an approved date-specific week menu override.
   * Records version snapshot and audit log. Throws on Firestore failure.
   */
  async publishWeekMenu(
    weekMenu: WeekMenu,
    adminEmail: string,
    changeSummary: string = 'Regular menu update'
  ): Promise<WeekMenu> {
    const newVersion = (weekMenu.version || 0) + 1;
    const nowIso = new Date().toISOString();

    const publishedMenu: WeekMenu = normalizeWeekMenuTimings({
      ...weekMenu,
      version: newVersion,
      isPublished: true,
      isRecurringTemplate: false,
      source: weekMenu.source || OFFICIAL_MENU_SOURCE,
      guidelines: weekMenu.guidelines || OFFICIAL_MESS_GUIDELINES,
      publishedAt: nowIso,
      publishedBy: adminEmail,
    });

    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      const weekRef = doc(privilegedDb, 'menuWeeks', publishedMenu.id);
      await setDoc(weekRef, publishedMenu);

      const versionRef = doc(privilegedDb, 'menuVersions', `${publishedMenu.id}-v${newVersion}`);
      const versionRecord: MenuVersion = {
        id: `${publishedMenu.id}-v${newVersion}`,
        weekId: publishedMenu.id,
        version: newVersion,
        publishedAt: nowIso,
        publishedBy: adminEmail,
        data: publishedMenu,
        changeSummary,
      };
      await setDoc(versionRef, versionRecord);

      await addDoc(collection(privilegedDb, 'auditLogs'), {
        action: 'publish_menu',
        performedBy: adminEmail,
        timestamp: nowIso,
        details: `Published version ${newVersion} for ${publishedMenu.label}. Changes: ${changeSummary}`,
        targetId: publishedMenu.id,
      });
    }

    await idbStorage.saveWeekMenu(publishedMenu);
    notifyLocalListeners(publishedMenu.id, publishedMenu);
    return publishedMenu;
  },

  /**
   * Publishes a WeekMenu's 7-day schedule as the global recurring menu template
   * stored at appConfig/recurringMenu (used for all weeks without a date-specific override).
   */
  async publishAsRecurringTemplate(
    weekMenu: WeekMenu,
    adminEmail: string,
    changeSummary: string = 'Updated recurring weekly mess menu'
  ): Promise<WeekMenu> {
    const nowIso = new Date().toISOString();
    let nextVersion = 1;

    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      const existingSnap = await getDoc(doc(privilegedDb, 'appConfig', 'recurringMenu'));
      if (existingSnap.exists()) {
        nextVersion = ((existingSnap.data() as RecurringMenuTemplate).version || 0) + 1;
      }

      const template: RecurringMenuTemplate = {
        id: 'recurringMenu',
        version: nextVersion,
        isPublished: true,
        source: weekMenu.source || OFFICIAL_MENU_SOURCE,
        publishedAt: nowIso,
        publishedBy: adminEmail,
        guidelines: weekMenu.guidelines || OFFICIAL_MESS_GUIDELINES,
        days: extractRecurringDaysFromWeekMenu(weekMenu),
      };

      await setDoc(doc(privilegedDb, 'appConfig', 'recurringMenu'), template);

      const materialized = materializeWeekFromRecurringTemplate(
        template,
        weekMenu.startDate,
        mealTimingService.getCurrentSchedule()
      );

      await setDoc(doc(privilegedDb, 'menuVersions', `recurringMenu-v${nextVersion}`), {
        id: `recurringMenu-v${nextVersion}`,
        weekId: 'recurringMenu',
        version: nextVersion,
        publishedAt: nowIso,
        publishedBy: adminEmail,
        data: materialized,
        changeSummary,
      });

      await addDoc(collection(privilegedDb, 'auditLogs'), {
        action: 'publish_recurring_menu',
        performedBy: adminEmail,
        timestamp: nowIso,
        details: `Published recurring menu template v${nextVersion}. Changes: ${changeSummary}`,
        targetId: 'appConfig/recurringMenu',
      });

      await idbStorage.saveRecurringTemplate(template);
      await idbStorage.saveWeekMenu(materialized);
      notifyLocalListeners(materialized.id, materialized);
      return materialized;
    }

    throw new Error('Firebase is not configured; cannot publish recurring menu template.');
  },

  /**
   * Saves a menu draft (does NOT affect the public student menu).
   */
  async saveDraft(draft: MenuDraft): Promise<void> {
    const draftWithTs: MenuDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };

    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      const draftRef = doc(privilegedDb, 'menuDrafts', draft.id);
      await setDoc(draftRef, draftWithTs);
    }

    try {
      const existingDrafts: MenuDraft[] = JSON.parse(localStorage.getItem('messsync_drafts') || '[]');
      const filtered = existingDrafts.filter((d) => d.id !== draft.id);
      filtered.unshift(draftWithTs);
      localStorage.setItem('messsync_drafts', JSON.stringify(filtered));
    } catch {}
  },

  /**
   * Fetches all saved drafts (admin only per Firestore security rules)
   */
  async getDrafts(): Promise<MenuDraft[]> {
    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      const snap = await getDocs(collection(privilegedDb, 'menuDrafts'));
      return snap.docs.map((d) => d.data() as MenuDraft);
    }

    try {
      return JSON.parse(localStorage.getItem('messsync_drafts') || '[]');
    } catch {
      return [];
    }
  },

  /**
   * Deletes a draft from Firestore and local cache
   */
  async deleteDraft(draftId: string): Promise<void> {
    const privilegedDb = adminDb || db;
    if (privilegedDb && isFirebaseConfigured()) {
      await deleteDoc(doc(privilegedDb, 'menuDrafts', draftId));
    }
    try {
      const existingDrafts: MenuDraft[] = JSON.parse(localStorage.getItem('messsync_drafts') || '[]');
      const filtered = existingDrafts.filter((d) => d.id !== draftId);
      localStorage.setItem('messsync_drafts', JSON.stringify(filtered));
    } catch {}
  },

  /**
   * Fetches published version history for a week (and recurringMenu template history)
   */
  async getVersionHistory(weekId: string): Promise<MenuVersion[]> {
    if (db && isFirebaseConfigured()) {
      try {
        const q = query(
          collection(db, 'menuVersions'),
          where('weekId', '==', weekId),
          orderBy('version', 'desc')
        );
        const snap = await getDocs(q);
        const list = snap.docs.map((d) => d.data() as MenuVersion);
        if (list.length > 0) return list;

        // If no week-specific versions exist, show recurring template versions
        const rq = query(
          collection(db, 'menuVersions'),
          where('weekId', '==', 'recurringMenu'),
          orderBy('version', 'desc')
        );
        const rSnap = await getDocs(rq);
        return rSnap.docs.map((d) => d.data() as MenuVersion);
      } catch (err) {
        console.warn('[menuService] Error fetching version history from Firestore:', err);
      }
    }

    return [];
  },
};
