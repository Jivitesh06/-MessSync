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
  Unsubscribe,
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { auth, db, isFirebaseConfigured } from './firebase';
import { idbStorage } from './idbStorage';
import {
  RatingAggregate,
  RatingRecord,
  FeedbackTag,
  PendingRatingQueueItem,
} from '@/types/rating';
import { getOrCreateDeviceId } from '@/utils/deviceId';

type AggregateListener = (agg: RatingAggregate) => void;
const localAggregateListeners = new Map<string, Set<AggregateListener>>();

function notifyLocalAggListeners(mealId: string, agg: RatingAggregate) {
  const listeners = localAggregateListeners.get(mealId);
  if (listeners) {
    listeners.forEach((fn) => fn(agg));
  }
}

/**
 * Ensures there is an authenticated Firebase identity (Anonymous Auth for students,
 * existing account for signed-in admins). Never replaces an active admin session.
 * Note: Clearing browser storage resets an anonymous Firebase identity.
 */
async function ensureAuthUid(): Promise<string> {
  if (auth && isFirebaseConfigured()) {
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

export const ratingService = {
  /**
   * Derives a mathematically exact RatingAggregate from confirmed individual rating documents.
   * Compatible with Firebase Spark (free) tier — requires no Cloud Functions.
   * Scaling note: Best suited for modest campus-scale ratings per meal/week.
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
    const tagCounts: Record<FeedbackTag, number> = {
      taste: 0,
      freshness: 0,
      variety: 0,
      quantity: 0,
      temperature: 0,
    };
    let sum = 0;

    records.forEach((r) => {
      const star = Math.max(1, Math.min(5, Math.round(r.rating))) as 1 | 2 | 3 | 4 | 5;
      dist[star] = (dist[star] || 0) + 1;
      sum += star;
      if (Array.isArray(r.tags)) {
        r.tags.forEach((tag) => {
          if (tag in tagCounts) {
            tagCounts[tag] = (tagCounts[tag] || 0) + 1;
          }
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
   * Single Spark-optimized real-time listener for ALL confirmed ratings in a given week range.
   * Replaces 28 separate per-meal listeners with 1 Firestore query.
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

    const unsub = onSnapshot(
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

    return unsub;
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

    // Show cached confirmed aggregate while loading / offline
    idbStorage.getRatingAggregate(mealId).then((cached) => {
      if (cached) callback(cached);
    });

    return () => {
      localAggregateListeners.get(mealId)?.delete(callback);
      if (firestoreUnsub) firestoreUnsub();
    };
  },

  /**
   * Retrieves the current authenticated browser identity's existing rating for a meal, if any.
   */
  async getMyExistingRating(mealId: string): Promise<RatingRecord | null> {
    if (db && isFirebaseConfigured() && navigator.onLine) {
      try {
        const uid = getCachedAuthUid() || (await ensureAuthUid());
        const docId = `${mealId}_${uid}`;
        const snap = await getDoc(doc(db, 'ratings', docId));
        if (snap.exists()) {
          const rec = snap.data() as RatingRecord;
          await idbStorage.saveMyRating(mealId, rec.rating, rec.tags || [], rec.comment);
          return rec;
        }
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
        createdAt: local.updatedAt,
        updatedAt: local.updatedAt,
        status: 'published',
      };
    }

    return null;
  },

  /**
   * Submits or edits a rating using Firebase Anonymous Auth identity.
   * - Online: writes strictly to Firestore; throws on failure (no silent fake success).
   * - Offline: queues in IndexedDB as pending; does NOT inflate confirmed public aggregates.
   */
  async submitRating(params: {
    mealId: string;
    date: string;
    slotId: string;
    mealName: string;
    rating: number; // 1 to 5 integer
    tags: FeedbackTag[];
    comment?: string;
  }): Promise<{
    success: boolean;
    isEdit: boolean;
    isOfflinePending: boolean;
    aggregate: RatingAggregate;
  }> {
    const cleanRating = Math.max(1, Math.min(5, Math.round(params.rating)));
    const cleanComment = params.comment?.trim()
      ? params.comment.trim().slice(0, 300)
      : undefined;
    const nowIso = new Date().toISOString();

    // Offline handling: queue safely without modifying confirmed public aggregate
    if (!navigator.onLine) {
      const tempUid = getCachedAuthUid() || getOrCreateDeviceId();
      const docId = `${params.mealId}_${tempUid}`;
      const existingLocal = await idbStorage.getMyRating(params.mealId);

      const queueItem: PendingRatingQueueItem = {
        id: `pending_${params.mealId}`,
        mealId: params.mealId,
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
      throw new Error('Firebase is not configured. Ratings cannot be confirmed.');
    }

    // Online: ensure Firebase Auth UID (Anonymous Auth for students, existing UID for admins)
    const uid = await ensureAuthUid();
    const docId = `${params.mealId}_${uid}`;
    const ratingRef = doc(db, 'ratings', docId);

    const existingSnap = await getDoc(ratingRef);
    const isEdit = existingSnap.exists();
    const existingData = isEdit ? (existingSnap.data() as RatingRecord) : null;

    const record: Record<string, any> = {
      id: docId,
      mealId: params.mealId,
      date: params.date,
      slotId: params.slotId,
      rating: cleanRating,
      tags: params.tags,
      deviceId: uid,
      createdAt: existingData ? existingData.createdAt : nowIso,
      updatedAt: nowIso,
      status: existingData ? existingData.status : 'published',
    };
    if (cleanComment) {
      record.comment = cleanComment;
    }

    // Strict write to Firestore (throws if rules reject or network fails)
    await setDoc(ratingRef, record);
    await idbStorage.saveMyRating(params.mealId, cleanRating, params.tags, cleanComment);

    // Recompute confirmed aggregate from Firestore records
    const confirmedQuery = query(
      collection(db, 'ratings'),
      where('mealId', '==', params.mealId),
      where('status', '==', 'published')
    );
    const snap = await getDocs(confirmedQuery);
    const confirmedRecords = snap.docs.map((d) => d.data() as RatingRecord);
    const updatedAggregate = this.computeAggregateFromRecords(
      params.mealId,
      confirmedRecords,
      params.mealName
    );

    await idbStorage.saveRatingAggregate(updatedAggregate);
    notifyLocalAggListeners(params.mealId, updatedAggregate);

    return {
      success: true,
      isEdit,
      isOfflinePending: false,
      aggregate: updatedAggregate,
    };
  },

  /**
   * Fetches published reviews for a meal from Firestore (or all statuses if includeModerated is true for admins).
   */
  async getMealReviews(
    mealId: string,
    includeModerated: boolean = false
  ): Promise<RatingRecord[]> {
    if (!db || !isFirebaseConfigured()) return [];

    try {
      const constraints = includeModerated
        ? [
            where('mealId', '==', mealId),
            orderBy('createdAt', 'desc'),
            limit(50),
          ]
        : [
            where('mealId', '==', mealId),
            where('status', '==', 'published'),
            orderBy('createdAt', 'desc'),
            limit(20),
          ];
      const q = query(collection(db, 'ratings'), ...constraints);
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as RatingRecord);
    } catch (err) {
      console.warn('[ratingService] Error fetching reviews from Firestore:', err);
      return [];
    }
  },

  /**
   * Moderates a review (flag, hide, or publish) — Admin only (enforced by Firestore rules).
   */
  async moderateReview(
    reviewId: string,
    status: 'published' | 'hidden' | 'flagged',
    adminEmail: string
  ): Promise<void> {
    if (!db || !isFirebaseConfigured()) {
      throw new Error('Firebase is not configured.');
    }

    const ref = doc(db, 'ratings', reviewId);
    await setDoc(ref, { status, isModerated: true }, { merge: true });

    await setDoc(doc(collection(db, 'auditLogs')), {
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
          date: parts.slice(0, 3).join('-'),
          slotId: parts[3] || 'meal',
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
      tagCounts: {
        taste: 0,
        freshness: 0,
        variety: 0,
        quantity: 0,
        temperature: 0,
      },
      lastUpdated: new Date().toISOString(),
    };
  },
};
