import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ANNOUNCEMENT_CATEGORIES } from '../data/academics';
import { formatRelativeTime } from '../utils/interactions';
import CommentSection from '../components/CommentSection';
import { IconDownload, IconSearch } from '../components/Icons';

function Announcements() {
  const { facultiesList, isAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('');
  const [openCommentsId, setOpenCommentsId] = useState('');

  useEffect(() => {
    const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const now = Date.now();
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((a) => {
          const status = a.status || 'Published';
          if (status !== 'Published') return false;
          if (a.expiryDate) {
            const exp = new Date(a.expiryDate).getTime();
            if (!Number.isNaN(exp) && exp < now) return false;
          }
          return true;
        });
      // Pinned & Urgent notices float to top
      list.sort((a, b) => {
        if (Boolean(b.isPinned) !== Boolean(a.isPinned)) return b.isPinned ? 1 : -1;
        const pOrder = { Urgent: 3, Important: 2, Normal: 1 };
        return (pOrder[b.priority] || 1) - (pOrder[a.priority] || 1);
      });
      setItems(list);
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const s = search.toLowerCase().trim();
    return items.filter((a) => {
      const mS =
        !s ||
        a.title?.toLowerCase().includes(s) ||
        (a.description || a.message || '').toLowerCase().includes(s) ||
        a.category?.toLowerCase().includes(s);
      const mC = !categoryFilter || a.category === categoryFilter;
      const mF = !facultyFilter || a.faculty === facultyFilter;
      return mS && mC && mF;
    });
  }, [items, search, categoryFilter, facultyFilter]);

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span> <span>University Announcements</span>
      </div>

      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">OFFICIAL NOTICE BOARD</span>
            <h1>📢 University Announcements &amp; Notices</h1>
            <p>Exam notices, registration deadlines, class suspension alerts, scholarships, seminars, and department updates.</p>
          </div>
          {isAdmin && (
            <Link to="/admin/announcements" className="btn-primary">+ Manage Announcements</Link>
          )}
        </div>
      </div>

      <div className="filter-panel">
        <div className="qa-toolbar">
          <div className="modern-search-wrap" style={{ flex: 1 }}>
            <IconSearch size={18} />
            <input type="text" placeholder="Search notices by title or keyword..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="compact-select">
            <option value="">All Categories</option>
            {ANNOUNCEMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={facultyFilter} onChange={(e) => setFacultyFilter(e.target.value)} className="compact-select">
            <option value="">All Audiences / Faculties</option>
            {facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading announcements...</p></div>
      ) : filtered.length === 0 ? (
        <div className="modern-empty">
          <h3>No active notices found</h3>
          <p>Published notices from the platform administrator will appear here.</p>
        </div>
      ) : (
        <div className="qa-list">
          {filtered.map((a) => (
            <article key={a.id} className={`notice-card ${a.priority === 'Urgent' ? 'notice-urgent' : ''}`}>
              <div className="resource-badge-group">
                {a.isPinned && <span className="verified-badge">📌 Pinned</span>}
                <span className={`status-badge ${a.priority === 'Urgent' ? 'status-rejected' : a.priority === 'Important' ? 'status-pending' : 'status-approved'}`}>
                  {a.priority || 'Normal'}
                </span>
                {a.category && <span className="resource-type-badge">{a.category}</span>}
                {a.faculty && <span className="meta-chip">{a.faculty}</span>}
                {a.department && <span className="meta-chip">{a.department}</span>}
              </div>

              <h3>{a.title}</h3>
              <p>{a.description || a.message}</p>

              <div className="qa-footer-row">
                <span className="muted-text">
                  Published by <strong>{a.createdByName || 'Administration'}</strong> · {formatRelativeTime(a.publishedAt || a.createdAt)}
                  {a.expiryDate ? ` · Expires ${a.expiryDate}` : ''}
                </span>
                <div className="modern-card-actions">
                  {a.attachmentUrl && (
                    <a href={a.attachmentUrl} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
                      <IconDownload size={13} /> Attachment
                    </a>
                  )}
                  {a.allowComments !== false && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => setOpenCommentsId(openCommentsId === a.id ? '' : a.id)}
                    >
                      {openCommentsId === a.id ? 'Hide Discussion' : `Comments (${Number(a.commentCount || 0)})`}
                    </button>
                  )}
                </div>
              </div>

              {openCommentsId === a.id && (
                <div style={{ marginTop: '16px' }}>
                  <CommentSection
                    parentCollection="announcements"
                    parentId={a.id}
                    parentOwnerId={a.createdBy}
                    parentTitle={a.title}
                    detailLink="/announcements"
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default Announcements;
