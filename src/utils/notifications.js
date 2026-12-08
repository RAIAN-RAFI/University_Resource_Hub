import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export async function createNotification({
  recipientId,
  type,
  title,
  message,
  link = '/',
  actorName = '',
  dedupeKey = '',
}) {
  if (!recipientId) return;
  try {
    const payload = {
      recipientId,
      type,
      title: title || 'URH Update',
      message,
      link,
      actorName,
      isRead: false,
      createdAt: serverTimestamp(),
    };
    if (dedupeKey) {
      await setDoc(doc(db, 'notifications', `${recipientId}_${dedupeKey}`), payload, { merge: true });
    } else {
      await addDoc(collection(db, 'notifications'), payload);
    }
  } catch (err) {
    console.warn('Notification write skipped:', err.message);
  }
}

export async function logAdminAction({
  adminId,
  adminName,
  action,
  targetType = '',
  targetId = '',
  details = '',
}) {
  if (!adminId) return;
  try {
    await addDoc(collection(db, 'adminLogs'), {
      adminId,
      adminName: adminName || 'Admin',
      action,
      targetType,
      targetId,
      details,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Admin log skipped:', err.message);
  }
}
