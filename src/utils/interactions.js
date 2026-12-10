import {
  doc,
  increment,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { createNotification } from './notifications';

/**
 * Atomic 1-like-per-user toggle using `{collectionName}/{itemId}/likes/{userId}`
 * Prevents duplicate likes or client-side counter manipulation.
 */
export async function toggleContentLike({
  collectionName,
  itemId,
  userId,
  actorName,
  ownerId,
  itemTitle,
  link,
}) {
  if (!collectionName || !itemId || !userId) return null;
  const itemRef = doc(db, collectionName, itemId);
  const likeRef = doc(db, collectionName, itemId, 'likes', userId);

  const liked = await runTransaction(db, async (tx) => {
    const itemSnap = await tx.get(itemRef);
    if (!itemSnap.exists()) throw new Error('Item not found.');
    const likeSnap = await tx.get(likeRef);
    const currentCount = Number(itemSnap.data().likeCount || 0);

    if (likeSnap.exists()) {
      tx.delete(likeRef);
      tx.update(itemRef, { likeCount: Math.max(0, currentCount - 1) });
      return false;
    } else {
      tx.set(likeRef, {
        userId,
        userName: actorName || 'Student',
        createdAt: serverTimestamp(),
      });
      tx.update(itemRef, { likeCount: currentCount + 1 });
      return true;
    }
  });

  if (liked && ownerId && ownerId !== userId) {
    // Fire-and-forget: a failed notification must never break the like itself
    createNotification({
      recipientId: ownerId,
      type: 'like',
      title: 'Someone liked your post',
      message: `${actorName || 'A student'} liked "${itemTitle}".`,
      link,
      dedupeKey: `like_${collectionName}_${itemId}_${userId}`,
    });
  }

  return liked;
}

export function shouldCountInteraction(kind, itemId, userId = 'anon', cooldownMs = 15 * 60 * 1000) {
  try {
    const key = `urh_track_${kind}_${userId}_${itemId}`;
    const last = Number(localStorage.getItem(key) || 0);
    const now = Date.now();
    if (now - last < cooldownMs) return false;
    localStorage.setItem(key, String(now));
    return true;
  } catch {
    return true;
  }
}

export async function recordView(collectionName, itemId, userId = 'anon') {
  if (!itemId || !shouldCountInteraction('view', `${collectionName}_${itemId}`, userId)) return;
  try {
    await updateDoc(doc(db, collectionName, itemId), { viewCount: increment(1) });
  } catch {
    /* ignore counter error if rules restrict anonymous increments */
  }
}

export async function recordDownload(collectionName, item, userId = 'anon') {
  if (!item?.id) return;
  recordLocalHistory('download', { ...item, contentType: collectionName });
  if (!shouldCountInteraction('download', `${collectionName}_${item.id}`, userId, 5 * 60 * 1000)) return;
  try {
    await updateDoc(doc(db, collectionName, item.id), { downloadCount: increment(1) });
  } catch {
    /* ignore counter error */
  }
}

export function recordLocalHistory(kind, item) {
  if (!item?.id) return;
  try {
    const storageKey = kind === 'download' ? 'urh_download_history' : 'urh_recent_views';
    const existing = JSON.parse(localStorage.getItem(storageKey) || '[]');
    const filtered = existing.filter((x) => !(x.id === item.id && x.contentType === item.contentType));
    const entry = {
      id: item.id,
      contentType: item.contentType || 'resources',
      title: item.title || 'Untitled',
      type: item.type || item.resourceType || 'Resource',
      subtitle: item.department || item.topicName || item.researchField || '',
      fileUrl: item.fileUrl || item.externalUrl || '',
      timestamp: Date.now(),
    };
    localStorage.setItem(storageKey, JSON.stringify([entry, ...filtered].slice(0, 40)));
  } catch {
    /* ignore storage quota */
  }
}

export function getLocalHistory(kind) {
  try {
    const storageKey = kind === 'download' ? 'urh_download_history' : 'urh_recent_views';
    return JSON.parse(localStorage.getItem(storageKey) || '[]');
  } catch {
    return [];
  }
}

export function calculatePopularityScore(item) {
  const downloads = Number(item.downloadCount || 0);
  const views = Number(item.viewCount || 0);
  const likes = Number(item.likeCount || 0);
  const bookmarks = Number(item.bookmarkCount || 0);
  const comments = Number(item.commentCount || 0);
  const ratingCount = Number(item.ratingCount || 0);
  const avgRating = ratingCount > 0 ? Number(item.ratingSum || 0) / ratingCount : 0;
  return 3 * downloads + 2 * views + 4 * likes + 4 * bookmarks + 2 * comments + 2 * avgRating;
}

export function getAverageRating(item) {
  const count = Number(item?.ratingCount || 0);
  if (count <= 0) return 0;
  return Number(item?.ratingSum || 0) / count;
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Just now';
  const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return date.toLocaleDateString();
}
