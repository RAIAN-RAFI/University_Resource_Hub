import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { toggleContentLike } from './interactions';

/**
 * Like state + toggle for any content document (resources, generalResources, researchPapers).
 *
 * - `liked` comes live from `{collection}/{id}/likes/{uid}`
 * - the heart/count update instantly (optimistic) and roll back if the write fails
 * - double-clicks are ignored while a toggle is in flight
 *
 * @param {object} p
 * @param {string} p.collectionName  Firestore collection of the item
 * @param {object} p.item            The item (needs id, likeCount, ownerId, title)
 * @param {string} p.link            Link used in the "someone liked your post" notification
 */
export function useLike({ collectionName, item, link }) {
  const { user, userProfile, isSuspended } = useAuth();
  const itemId = item?.id;
  const uid = user?.uid;

  const [serverLiked, setServerLiked] = useState(false);
  // optimistic = { value, base }: what we expect the server to become, and what it was when we clicked
  const [optimistic, setOptimistic] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  // Live "did I like this?" state (state is only set inside the snapshot callback)
  useEffect(() => {
    if (!uid || !itemId) return undefined;
    const unsub = onSnapshot(
      doc(db, collectionName, itemId, 'likes', uid),
      (snap) => {
        const exists = snap.exists();
        setServerLiked(exists);
        // Server caught up with our click -> drop the optimistic value
        setOptimistic((prev) => (prev && prev.base !== exists ? null : prev));
      },
      () => {}
    );
    return () => unsub();
  }, [uid, itemId, collectionName]);

  const effectiveServerLiked = uid ? serverLiked : false;
  const optimisticActive = Boolean(uid) && optimistic !== null && optimistic.base === effectiveServerLiked;
  const liked = optimisticActive ? optimistic.value : effectiveServerLiked;
  const delta = optimisticActive ? (optimistic.value ? 1 : -1) : 0;
  const count = Math.max(0, Number(item?.likeCount || 0) + delta);

  const toggle = async () => {
    if (!uid || !itemId || isSuspended || busyRef.current) return;
    busyRef.current = true;
    setPending(true);
    setError('');
    setOptimistic({ value: !liked, base: effectiveServerLiked });
    try {
      await toggleContentLike({
        collectionName,
        itemId,
        userId: uid,
        actorName: userProfile?.username || user.displayName || user.email,
        ownerId: item?.ownerId,
        itemTitle: item?.title,
        link,
      });
    } catch (err) {
      setOptimistic(null); // roll back the heart + count
      setError(
        err?.code === 'permission-denied'
          ? 'Like was blocked by Firestore security rules. Please publish the updated firestore.rules file.'
          : err?.message || 'Could not update like. Please try again.'
      );
    } finally {
      busyRef.current = false;
      setPending(false);
    }
  };

  return { liked, count, toggle, pending, error, canLike: Boolean(uid) && !isSuspended };
}
