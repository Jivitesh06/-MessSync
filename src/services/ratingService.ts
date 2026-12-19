import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
  orderBy,
  limit,
  serverTimestamp,
  getAggregateFromServer,
  count as aggCount,
  sum as aggSum,
  average as aggAverage,
  Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { auth, db, adminDb, isFirebaseConfigured } from './firebase';
import { idbStorage } from './idbStorage';
import {
  RatingAggregate,
  RatingRecord,
  FeedbackTag,
  HistoricalMealStats,
  PendingRatingQueueItem,
} from '@/types/rating';
import { getOrCreateDeviceId } from '@/utils/deviceId';

type AggregateListener = (agg: RatingAggregate) => void;
const localAggregateListeners = new Map<string, Set<AggregateListener>>();
const anyRatingChangedListeners = new Set<() => void>();

function notifyAnyRatingChanged() {
  anyRatingChangedListeners.forEach((fn) => fn());
}

// In-flight submission lock prevents rapid double-taps / concurrent duplicates per meal
const inFlightSubmissions = new Set<string>();

// Wait for initial Firebase Auth hydration once before calling signInAnonymously
let authHydrationPromise: Promise<void> | null = null;
function waitForAuthHydration(): Promise<void> {
  if (!auth) return Promise.resolve();
  if (auth.currentUser) return Promise.resolve();
  if (!authHydrationPromise) {
    authHydrationPromise = new Promise((resolve) => {
      const unsub = onAuthStateChanged(auth!, () => {
        unsub();
        resolve();
      });
    });
  }
  return authHydrationPromise;
}

function notifyLocalAggListeners(mealId: string, agg: RatingAggregate) {
  const listeners = localAggregateListeners.get(mealId);
  if (listeners) {
    listeners.forEach((fn) => fn(agg));
  }
}

/**
 * Maps technical Firebase/Firestore errors into clear, student-friendly messages.
 * Logs raw details to console for debugging.
 */
export function getFriendlyRatingError(err: any): string {
  const code = err?.code || '';
  const msg = String(err?.message || '').toLowerCase();

  if (code === 'permission-denied' || msg.includes('insufficient permissions')) {
    if (msg.includes('future') || msg.includes('eligible')) {
      return 'Rating opens when the meal starts.';
    }
    return 'Unable to save your rating right now. Please make sure the meal has started and try again.';
  }
  if (code === 'auth/network-request-failed' || code === 'unavailable' || !navigator.onLine) {
    return 'You appear to be offline. Please check your connection and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Anonymous rating sign-in is temporarily unavailable. Please try again later.';
  }
  if (code === 'resource-exhausted') {
    return 'Rating service is busy right now. Please try again in a moment.';
  }
  if (msg.includes('already submitting')) {
    return 'Your rating is already being saved. Please wait a moment.';
  }
  return 'Could not save your rating right now. Please try again.';
}

/**
 * Ensures there is a persistent authenticated Firebase identity before rating:
 * - Reuses existing signed-in admin or anonymous user (never replaces an admin session).
 * - Waits for Auth hydration so a returning anonymous UID is preserved across reloads/restarts.
 * Note: Clearing browser storage or switching browsers resets an anonymous UID.
 */
async function ensureAuthUid(): Promise<string> {
  if (auth && isFirebaseConfigured()) {
    await waitForAuthHydration();
    if (auth.currentUser) {
      return auth.currentUser.uid;
    }
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  }
  return getOrCreateDeviceId();
}

function getCachedAuthUid(): string | null {
  if (auth?.currentUser) return auth.currentUser.uid;
  return null;
}

const MEAL_CATEGORY_LABELS: Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Evening Snacks',
  dinner: 'Dinner',
};

export const ratingService = {
  /**
   * Computes an exact daily meal aggregate from individual confirmed rating records.
   */
  computeAggregateFromRecords(
    mealId: string,
    records: RatingRecord[],
    mealName: string = 'Meal'
  ): RatingAggregate {
    const parts = mealId.split('-');
    const date = parts.slice(0, 3).join('-');
    const slotId = parts[3] || 'meal';

    const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const tagCounts: Record<string, number> = {};
    let sum = 0;

    records.forEach((r) => {
      const star = Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      dist[star] = (dist[star] || 0) + 1;
      sum += star;
      if (Array.isArray(r.tags)) {
        r.tags.forEach((tag) => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      }
    });

    const count = records.length;
    const average = count > 0 ? Number((sum / count).toFixed(2)) : 0;

    return {
      mealId,
      date,
      slotId,
      mealName,
      average,
      count,
      distribution: dist,
      tagCounts,
      lastUpdated: new Date().toISOString(),
    };
  },

  /**
   * Computes weighted historical average across individual ratings (never average of daily averages).
   */
  computeWeightedOverallStats(
    slotId: 'breakfast' | 'lunch' | 'snacks' | 'dinner',
    ratings: number[]
  ): HistoricalMealStats {
    const count = ratings.length;
    const sum = ratings.reduce((acc, r) => acc + r, 0);
    const average = count > 0 ? Number((sum / count).toFixed(2)) : 0;
    return {
      slotId,
      label: MEAL_CATEGORY_LABELS[slotId],
      average,
      count,
      sum,
    };
  },

  /**
   * Spark-optimized historical overall ratings per meal category using Firestore native
   * aggregation queries (count, sum, average).
   * Only 1 read per 1,000 index entries matched — does NOT download all historical documents.
   */
  async getHistoricalMealCategoryStats(): Promise<
    Record<'breakfast' | 'lunch' | 'snacks' | 'dinner', HistoricalMealStats>
  > {
    const slots: ('breakfast' | 'lunch' | 'snacks' | 'dinner')[] = [
      'breakfast',
      'lunch',
      'snacks',
      'dinner',
    ];

    const empty = {
      breakfast: this.computeWeightedOverallStats('breakfast', []),
      lunch: this.computeWeightedOverallStats('lunch', []),
      snacks: this.computeWeightedOverallStats('snacks', []),
      dinner: this.computeWeightedOverallStats('dinner', []),
    };

    if (!db || !isFirebaseConfigured()) {
      return empty;
    }

    const result = { ...empty };

    await Promise.all(
      slots.map(async (slotId) => {
        try {
          const q = query(
            collection(db!, 'ratings'),
            where('status', '==', 'published'),
            where('slotId', '==', slotId)
          );
          const snap = await getAggregateFromServer(q, {
            totalCount: aggCount(),
            totalSum: aggSum('rating'),
            weightedAvg: aggAverage('rating'),
          });
          const data = snap.data();
          const count = Number(data.totalCount || 0);
          const sum = Number(data.totalSum || 0);
          const avg =
            count > 0
              ? Number((data.weightedAvg ?? sum / count).toFixed(2))
              : 0;
          result[slotId] = {
            slotId,
            label: MEAL_CATEGORY_LABELS[slotId],
            average: avg,
            count,
            sum,
          };
        } catch (err) {
          console.warn(`[ratingService] Historical aggregate note for ${slotId}:`, err);
        }
      })
    );

    return result;
  },

  /**
   * Single Spark-efficient real-time listener for ALL confirmed ratings in a given week range.
   */
  subscribeToWeekRatings(
    startDate: string,
    endDate: string,
    callback: (aggregates: Record<string, RatingAggregate>) => void
  ): Unsubscribe {
    if (!db || !isFirebaseConfigured()) {
      callback({});
      return () => {};
    }

    const q = query(
      collection(db, 'ratings'),
      where('status', '==', 'published'),
      where('date', '>=', startDate),
      where('date', '<=', endDate)
    );

    return onSnapshot(
      q,
      (snap) => {
        const grouped = new Map<string, RatingRecord[]>();
        snap.docs.forEach((d) => {
          const rec = d.data() as RatingRecord;
          if (!rec.mealId) return;
          if (!grouped.has(rec.mealId)) grouped.set(rec.mealId, []);
          grouped.get(rec.mealId)!.push(rec);
        });

        const aggregates: Record<string, RatingAggregate> = {};
        grouped.forEach((records, mealId) => {
          const agg = this.computeAggregateFromRecords(mealId, records);
          aggregates[mealId] = agg;
          idbStorage.saveRatingAggregate(agg);
          notifyLocalAggListeners(mealId, agg);
        });

        callback(aggregates);
      },
      (err) => {
        console.warn('[ratingService] Week ratings listener error:', err);
      }
    );
  },

  /**
   * Subscribes to real-time confirmed rating aggregates for a single meal occurrence.
   */
  subscribeToRating(mealId: string, callback: AggregateListener): Unsubscribe {
    if (!localAggregateListeners.has(mealId)) {
      localAggregateListeners.set(mealId, new Set());
    }
    localAggregateListeners.get(mealId)!.add(callback);

    let firestoreUnsub: Unsubscribe | null = null;

    if (db && isFirebaseConfigured()) {
      try {
        const ratingsQuery = query(
          collection(db, 'ratings'),
          where('mealId', '==', mealId),
          where('status', '==', 'published')
        );

        firestoreUnsub = onSnapshot(
          ratingsQuery,
          (snap) => {
            const records = snap.docs.map((d) => d.data() as RatingRecord);
            const computed = this.computeAggregateFromRecords(mealId, records);
            idbStorage.saveRatingAggregate(computed);
            callback(computed);
          },
          (err) => {
            console.warn('[ratingService] Firestore rating listener error:', err);
          }
        );
      } catch (err) {
        console.warn('[ratingService] Error setting up rating listener:', err);
      }
    }

    idbStorage.getRatingAggregate(mealId).then((cached) => {
      if (cached) callback(cached);
    });

    return () => {
      localAggregateListeners.get(mealId)?.delete(callback);
      if (firestoreUnsub) firestoreUnsub();
    };
  },

  /**
   * Restores the authenticated browser identity's existing rating for a specific meal occurrence.
   */
  async getMyExistingRating(mealId: string): Promise<RatingRecord | null> {
    if (db && isFirebaseConfigured() && navigator.onLine) {
      try {
        const uid = await ensureAuthUid();
        const docId = `${mealId}_${uid}`;
        const snap = await getDoc(doc(db, 'ratings', docId));
        if (snap.exists()) {
          const rec = snap.data() as RatingRecord;
          await idbStorage.saveMyRating(mealId, rec.rating, rec.tags || [], rec.comment);
          return rec;
        }
        return null;
      } catch (err) {
        console.warn('[ratingService] Existing rating lookup error:', err);
      }
    }

    const local = await idbStorage.getMyRating(mealId);
    if (local) {
      const uid = getCachedAuthUid() || getOrCreateDeviceId();
      return {
        id: `${mealId}_${uid}`,
        mealId,
        date: mealId.split('-').slice(0, 3).join('-'),
        slotId: mealId.split('-')[3] || 'meal',
        rating: local.rating,
        tags: (local.tags || []) as FeedbackTag[],
        comment: local.comment,
        deviceId: uid,
        userId: uid,
        createdAt: local.updatedAt,
        updatedAt: local.updatedAt,
        status: 'published',
      };
    }

    return null;
  },

  /**
   * Submits or edits a rating using persistent Firebase Anonymous Auth identity.
   * - One rating per UID per date per meal: docId = `${date}-${slotId}_${uid}`
   * - Online: writes strictly to Firestore with serverTimestamp(); throws friendly error on failure.
   * - Offline: queues in IndexedDB as pending without inflating confirmed aggregates.
   */
  async submitRating(params: {
    mealId: string;
    date: string;
    slotId: string;
    mealName: string;
    rating: number;
    tags: FeedbackTag[];
    comment?: string;
  }): Promise<{
    success: boolean;
    isEdit: boolean;
    isOfflinePending: boolean;
    aggregate: RatingAggregate;
  }> {
    if (inFlightSubmissions.has(params.mealId)) {
      throw new Error('Already submitting rating for this meal.');
    }

    inFlightSubmissions.add(params.mealId);

    try {
      const cleanRating = Math.max(1, Math.min(5, Math.round(params.rating)));
      const cleanComment = params.comment?.trim()
        ? params.comment.trim().slice(0, 300)
        : undefined;
      const nowIso = new Date().toISOString();

      // Offline: queue safely without modifying confirmed public aggregate
      if (!navigator.onLine) {
        const tempUid = getCachedAuthUid() || getOrCreateDeviceId();
        const existingLocal = await idbStorage.getMyRating(params.mealId);

        const queueItem: PendingRatingQueueItem = {
          id: `pending_${params.mealId}`,
          mealId: params.mealId,
          date: params.date,
          slotId: params.slotId,
          rating: cleanRating,
          tags: params.tags,
          comment: cleanComment,
          deviceId: tempUid,
          timestamp: nowIso,
          synced: false,
          retryCount: 0,
        };
        await idbStorage.enqueuePendingRating(queueItem);
        await idbStorage.saveMyRating(params.mealId, cleanRating, params.tags, cleanComment);

        const confirmedCached =
          (await idbStorage.getRatingAggregate(params.mealId)) ||
          this.getDefaultAggregate(params.mealId, params.date, params.slotId, params.mealName);

        return {
          success: true,
          isEdit: Boolean(existingLocal),
          isOfflinePending: true,
          aggregate: confirmedCached,
        };
      }

      if (!db || !isFirebaseConfigured()) {
        throw new Error('Firebase is not configured.');
      }

      // Online: wait for Auth hydration & sign in anonymously if needed
      const uid = await ensureAuthUid();
      const normalizedMealId = `${params.date}-${params.slotId}`;
      const docId = `${normalizedMealId}_${uid}`;
      const ratingRef = doc(db, 'ratings', docId);

      // Safe existence check (firestore.rules allows get when resource == null for authenticated users)
      const existingSnap = await getDoc(ratingRef);
      const isEdit = existingSnap.exists();
      const existingData = isEdit ? (existingSnap.data() as RatingRecord) : null;

      const record: Record<string, any> = {
        id: docId,
        mealId: normalizedMealId,
        date: params.date,
        slotId: params.slotId,
        rating: cleanRating,
        tags: Array.from(new Set(params.tags)),
        deviceId: uid,
        userId: uid,
        createdAt: isEdit && existingData ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: isEdit && existingData ? existingData.status : 'published',
      };
      if (cleanComment) {
        record.comment = cleanComment;
      }

      await setDoc(ratingRef, record);
      await idbStorage.saveMyRating(normalizedMealId, cleanRating, params.tags, cleanComment);

      // Recompute confirmed daily aggregate from Firestore
      const confirmedQuery = query(
        collection(db, 'ratings'),
        where('mealId', '==', normalizedMealId),
        where('status', '==', 'published')
      );
      const snap = await getDocs(confirmedQuery);
      const confirmedRecords = snap.docs.map((d) => d.data() as RatingRecord);
      const updatedAggregate = this.computeAggregateFromRecords(
        normalizedMealId,
        confirmedRecords,
        params.mealName
      );

      await idbStorage.saveRatingAggregate(updatedAggregate);
      notifyLocalAggListeners(normalizedMealId, updatedAggregate);
      notifyAnyRatingChanged();

      return {
        success: true,
        isEdit,
        isOfflinePending: false,
        aggregate: updatedAggregate,
      };
    } catch (err) {
      console.error('[ratingService] Rating submit technical error:', err);
      throw err;
    } finally {
      inFlightSubmissions.delete(params.mealId);
    }
  },

  /**
   * Fetches recent published reviews across dates using the existing (status, date) composite index.
   * Lightweight Spark-friendly query (capped at maxCount).
   */
  async getRecentPublishedReviews(maxCount: number = 12): Promise<RatingRecord[]> {
    if (!db || !isFirebaseConfigured()) return [];
    try {
      const q = query(
        collection(db, 'ratings'),
        where('status', '==', 'published'),
        orderBy('date', 'desc'),
        limit(maxCount)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as RatingRecord);
    } catch (err) {
      console.warn('[ratingService] Recent reviews lookup note:', err);
      return [];
    }
  },

  /**
   * Fetches published reviews for a meal (or all statuses when includeModerated is true for admins).
   */
  async getMealReviews(
    mealId: string,
    includeModerated: boolean = false
  ): Promise<RatingRecord[]> {
    const targetDb = includeModerated ? adminDb || db : db;
    if (!targetDb || !isFirebaseConfigured()) return [];

    try {
      const constraints = includeModerated
        ? [where('mealId', '==', mealId), orderBy('createdAt', 'desc'), limit(50)]
        : [
            where('mealId', '==', mealId),
            where('status', '==', 'published'),
            orderBy('createdAt', 'desc'),
            limit(20),
          ];
      const q = query(collection(targetDb, 'ratings'), ...constraints);
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as RatingRecord);
    } catch (err) {
      console.warn('[ratingService] Error fetching reviews from Firestore:', err);
      return [];
    }
  },

  /**
   * Moderates a review (Admin only — enforced by Firestore rules).
   */
  async moderateReview(
    reviewId: string,
    status: 'published' | 'hidden' | 'flagged',
    adminEmail: string
  ): Promise<void> {
    const privilegedDb = adminDb || db;
    if (!privilegedDb || !isFirebaseConfigured()) {
      throw new Error('Firebase is not configured.');
    }

    const ref = doc(privilegedDb, 'ratings', reviewId);
    await setDoc(ref, { status, isModerated: true }, { merge: true });

    await setDoc(doc(collection(privilegedDb, 'auditLogs')), {
      action: 'moderate_review',
      performedBy: adminEmail,
      timestamp: new Date().toISOString(),
      details: `Set review ${reviewId} status to ${status}`,
      targetId: reviewId,
    });
  },

  /**
   * Syncs pending offline ratings when connection is restored.
   */
  async syncPendingRatings(): Promise<number> {
    if (!navigator.onLine || !db || !isFirebaseConfigured()) return 0;

    const pendingItems = await idbStorage.getPendingRatings();
    if (!pendingItems.length) return 0;

    let syncedCount = 0;
    for (const item of pendingItems) {
      try {
        const parts = item.mealId.split('-');
        await this.submitRating({
          mealId: item.mealId,
          date: item.date || parts.slice(0, 3).join('-'),
          slotId: item.slotId || parts[3] || 'meal',
          mealName: 'Meal',
          rating: item.rating,
          tags: item.tags,
          comment: item.comment,
        });
        await idbStorage.removePendingRating(item.id);
        syncedCount++;
      } catch (err) {
        console.warn('[ratingService] Failed to sync pending rating:', item.id, err);
      }
    }
    return syncedCount;
  },

  onAnyRatingChanged(listener: () => void): () => void {
    anyRatingChangedListeners.add(listener);
    return () => {
      anyRatingChangedListeners.delete(listener);
    };
  },

  getDefaultAggregate(
    mealId: string,
    date: string,
    slotId: string,
    mealName: string
  ): RatingAggregate {
    return {
      mealId,
      date,
      slotId,
      mealName,
      average: 0,
      count: 0,
      distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      tagCounts: {},
      lastUpdated: new Date().toISOString(),
    };
  },
};
