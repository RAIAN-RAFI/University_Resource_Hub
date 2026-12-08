import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { IconBookmark } from './Icons';

const SUGGESTED_COLLECTIONS = [
  'Midterm Preparation',
  'Final Exam',
  'Research Reading List',
  'Programming & Tech',
  'Important PDFs',
];

function BookmarkModal({ isOpen, onClose, item, contentType = 'academic', collectionName = 'resources' }) {
  const { bookmarksMap } = useAuth();
  if (!isOpen || !item) return null;
  const bookmarkId = contentType === 'academic' ? item.id : `${contentType}_${item.id}`;
  const existingBookmark = bookmarksMap[bookmarkId] || bookmarksMap[item.id] || null;

  return (
    <BookmarkModalInner
      key={`${bookmarkId}-${existingBookmark?.collectionName || 'new'}-${existingBookmark?.note || ''}`}
      onClose={onClose}
      item={item}
      contentType={contentType}
      collectionName={collectionName}
      bookmarkId={existingBookmark ? existingBookmark.id : bookmarkId}
      existingBookmark={existingBookmark}
    />
  );
}

function BookmarkModalInner({ onClose, item, contentType, collectionName, bookmarkId, existingBookmark }) {
  const { user } = useAuth();
  const [collections, setCollections] = useState([]);
  const [selectedCollection, setSelectedCollection] = useState(
    existingBookmark?.collectionName || 'All Saved'
  );
  const [newCollectionName, setNewCollectionName] = useState('');
  const [personalNote, setPersonalNote] = useState(existingBookmark?.note || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!user) return;
    const unsub = onSnapshot(collection(db, 'users', user.uid, 'collections'), (snap) => {
      setCollections(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [user]);

  const detailRoute =
    contentType === 'research'
      ? `/research-papers/${item.id}`
      : contentType === 'general'
      ? `/general-resources?open=${item.id}`
      : `/resource/${item.id}`;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setFeedback('');

    try {
      let colName = selectedCollection;
      if (newCollectionName.trim()) {
        colName = newCollectionName.trim();
        const colId = colName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        await setDoc(
          doc(db, 'users', user.uid, 'collections', colId),
          { name: colName, createdAt: serverTimestamp() },
          { merge: true }
        );
      }

      const bookmarkRef = doc(db, 'users', user.uid, 'bookmarks', bookmarkId);
      const itemRef = doc(db, collectionName, item.id);

      await runTransaction(db, async (tx) => {
        const bSnap = await tx.get(bookmarkRef);
        const iSnap = await tx.get(itemRef);
        tx.set(
          bookmarkRef,
          {
            itemId: item.id,
            resourceId: item.id,
            contentType,
            targetCollection: collectionName,
            detailRoute,
            title: item.title || 'Untitled',
            categoryLabel: item.department || item.topicName || item.researchField || '',
            type: item.type || item.resourceType || (contentType === 'research' ? 'Research Paper' : 'Resource'),
            fileUrl: item.fileUrl || item.externalUrl || '',
            collectionName: colName,
            note: personalNote.trim(),
            updatedAt: serverTimestamp(),
            createdAt: bSnap.exists() ? bSnap.data().createdAt : serverTimestamp(),
          },
          { merge: true }
        );

        if (!bSnap.exists() && iSnap.exists()) {
          tx.update(itemRef, { bookmarkCount: increment(1) });
        }
      });

      setFeedback('Saved to Favorites & Library!');
      window.setTimeout(() => onClose(), 650);
    } catch (err) {
      setFeedback('Error saving bookmark: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!user || !existingBookmark) return;
    setSaving(true);
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', bookmarkId));
      const itemRef = doc(db, collectionName, item.id);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(itemRef);
        if (snap.exists() && Number(snap.data().bookmarkCount || 0) > 0) {
          tx.update(itemRef, { bookmarkCount: increment(-1) });
        }
      });
      onClose();
    } catch (err) {
      setFeedback('Error removing: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const allCollectionOptions = Array.from(
    new Set(['All Saved', ...SUGGESTED_COLLECTIONS, ...collections.map((c) => c.name)])
  );

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bookmark-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-row">
            <span className="modal-icon-primary"><IconBookmark size={18} filled /></span>
            <div>
              <h3 id="bookmark-modal-title">{existingBookmark ? 'Edit Favorite' : 'Save to Favorites'}</h3>
              <p className="modal-subtitle">{item.title}</p>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSave} className="modal-form">
          <label>
            Bookmark Collection
            <select value={selectedCollection} onChange={(e) => setSelectedCollection(e.target.value)}>
              {allCollectionOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <label>
            Or Create New Collection
            <input
              type="text"
              placeholder="e.g. Semester 3 Finals"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
            />
          </label>

          <label>
            Private Study Note
            <textarea
              rows={3}
              placeholder="Private notes visible only to you..."
              value={personalNote}
              onChange={(e) => setPersonalNote(e.target.value)}
            />
          </label>

          {feedback && (
            <div className={`alert-inline ${feedback.startsWith('Error') ? 'alert-error' : 'alert-success'}`}>
              {feedback}
            </div>
          )}

          <div className="modal-actions">
            {existingBookmark && (
              <button type="button" className="btn-danger-outline" onClick={handleRemove} disabled={saving}>
                Remove
              </button>
            )}
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Favorite'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default BookmarkModal;
