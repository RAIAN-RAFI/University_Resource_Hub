import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { formatRelativeTime } from '../utils/interactions';

function Notifications() {
  const { user, userProfile } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [localPrefs, setLocalPrefs] = useState(null);

  const prefs = localPrefs ?? {
    comments: true,
    replies: true,
    likes: true,
    answers: true,
    announcements: true,
    routines: true,
    ...(userProfile?.notificationPreferences || {}),
  };

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'notifications'), where('recipientId', '==', user.uid));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setNotifications(list);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, [user]);

  const markAsRead = async (notif) => {
    if (!notif.isRead) {
      await updateDoc(doc(db, 'notifications', notif.id), { isRead: true }).catch(() => {});
    }
    if (notif.link) navigate(notif.link);
  };

  const markAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { isRead: true }));
    await batch.commit();
  };

  const togglePref = async (key) => {
    if (!user) return;
    const next = { ...prefs, [key]: !prefs[key] };
    setLocalPrefs(next);
    await updateDoc(doc(db, 'users', user.uid), { notificationPreferences: next }).catch(() => {});
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">UNIVERSITY RESOURCE HUB · ALERTS</span>
            <h1>🔔 Notifications ({unreadCount} unread)</h1>
            <p>Comments, threaded replies, likes, Q&amp;A answers, routines, and official announcements.</p>
          </div>
          {unreadCount > 0 && (
            <button type="button" className="btn-primary" onClick={markAllRead}>Mark All as Read</button>
          )}
        </div>
      </div>

      <div className="notif-layout">
        <div className="notif-main">
          {loading ? (
            <div className="modern-loading"><div className="loading-spinner"></div><p>Loading notifications...</p></div>
          ) : notifications.length === 0 ? (
            <div className="modern-empty"><h3>All caught up!</h3><p>No notifications yet.</p></div>
          ) : (
            <div className="notif-list">
              {notifications.map((n) => (
                <div key={n.id} className={`notif-card ${n.isRead ? 'read' : 'unread'}`}>
                  <div className="notif-card-body" onClick={() => markAsRead(n)}>
                    <div className="notif-card-top">
                      <strong>{n.title || 'URH Update'}</strong>
                      <span className="muted-text">{formatRelativeTime(n.createdAt)}</span>
                    </div>
                    <p>{n.message}</p>
                  </div>
                  <div className="notif-card-actions">
                    {!n.isRead && (
                      <button type="button" className="btn-ghost btn-sm" onClick={() => updateDoc(doc(db, 'notifications', n.id), { isRead: true })}>
                        Mark read
                      </button>
                    )}
                    <button type="button" className="btn-danger-outline btn-sm" onClick={() => deleteDoc(doc(db, 'notifications', n.id))}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="notif-prefs-card">
          <h3>Notification Preferences</h3>
          <div className="prefs-list">
            {[
              ['comments', 'Comments on my uploads'],
              ['replies', 'Replies to my comments'],
              ['likes', 'Likes on my content'],
              ['answers', 'Q&A answers & acceptances'],
              ['announcements', 'University notices'],
              ['routines', 'New academic routines'],
            ].map(([key, label]) => (
              <label key={key} className="pref-toggle">
                <input type="checkbox" checked={prefs[key]} onChange={() => togglePref(key)} />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default Notifications;
