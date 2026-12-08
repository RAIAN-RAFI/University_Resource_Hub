import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { getLocalHistory } from '../utils/interactions';
import BookmarkModal from '../components/BookmarkModal';
import { IconDownload, IconEye } from '../components/Icons';

function Library() {
  const { user, bookmarksMap } = useAuth();
  const [activeTab, setActiveTab] = useState('saved');
  const [search, setSearch] = useState('');
  const [contentFilter, setContentFilter] = useState('all');
  const [selectedCollection, setSelectedCollection] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [editTarget, setEditTarget] = useState(null);

  const savedList = useMemo(() => Object.values(bookmarksMap), [bookmarksMap]);
  const recentViews = useMemo(() => getLocalHistory('view'), []);
  const downloadHistory = useMemo(() => getLocalHistory('download'), []);

  const collectionsList = useMemo(() => {
    const counts = {};
    savedList.forEach((b) => {
      const c = b.collectionName || 'All Saved';
      counts[c] = (counts[c] || 0) + 1;
    });
    return Object.entries(counts);
  }, [savedList]);

  const filteredSaved = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = savedList.filter((b) => {
      const mCol = selectedCollection === 'All' || (b.collectionName || 'All Saved') === selectedCollection;
      const mArea = contentFilter === 'all' || (b.contentType || 'academic') === contentFilter;
      const mQ =
        !q ||
        b.title?.toLowerCase().includes(q) ||
        b.categoryLabel?.toLowerCase().includes(q) ||
        b.note?.toLowerCase().includes(q);
      return mCol && mArea && mQ;
    });
    if (sortBy === 'type') return [...list].sort((a, b) => (a.contentType || '').localeCompare(b.contentType || ''));
    if (sortBy === 'category') return [...list].sort((a, b) => (a.categoryLabel || '').localeCompare(b.categoryLabel || ''));
    return list;
  }, [savedList, selectedCollection, contentFilter, search, sortBy]);

  const removeBookmark = async (id) => {
    if (!user) return;
    await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', id));
  };

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <span className="section-eyebrow">PRIVATE FAVORITES &amp; STUDY LIBRARY</span>
        <h1>🔖 My Bookmarks &amp; Collections</h1>
        <p>Save Academic Resources, General Resources, and Research Papers into private collections visible only to you.</p>
      </div>

      <div className="discovery-tabs-bar">
        <div className="discovery-tabs">
          <button type="button" className={`discovery-tab ${activeTab === 'saved' ? 'active' : ''}`} onClick={() => setActiveTab('saved')}>
            All Favorites ({savedList.length})
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'collections' ? 'active' : ''}`} onClick={() => setActiveTab('collections')}>
            Collections ({collectionsList.length})
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'recent' ? 'active' : ''}`} onClick={() => setActiveTab('recent')}>
            Recently Viewed
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'downloads' ? 'active' : ''}`} onClick={() => setActiveTab('downloads')}>
            Download History
          </button>
        </div>
      </div>

      {(activeTab === 'saved' || activeTab === 'collections') && (
        <>
          <div className="library-controls">
            <input type="text" placeholder="Search saved items or personal notes..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select value={contentFilter} onChange={(e) => setContentFilter(e.target.value)} className="compact-select">
              <option value="all">All Areas</option>
              <option value="academic">Academic Resources</option>
              <option value="general">General Resources</option>
              <option value="research">Research Papers</option>
            </select>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="compact-select">
              <option value="newest">Sort: Date Saved</option>
              <option value="category">Sort: Category</option>
              <option value="type">Sort: Content Type</option>
            </select>
          </div>

          {activeTab === 'collections' && (
            <div className="pills" style={{ marginBottom: '18px' }}>
              <button type="button" className={`pill modern-pill ${selectedCollection === 'All' ? 'active' : ''}`} onClick={() => setSelectedCollection('All')}>
                All ({savedList.length})
              </button>
              {collectionsList.map(([name, cnt]) => (
                <button key={name} type="button" className={`pill modern-pill ${selectedCollection === name ? 'active' : ''}`} onClick={() => setSelectedCollection(name)}>
                  📁 {name} ({cnt})
                </button>
              ))}
            </div>
          )}

          {filteredSaved.length === 0 ? (
            <div className="modern-empty">
              <p>No favorites saved yet.</p>
              <Link to="/" className="btn-primary">Discover Content</Link>
            </div>
          ) : (
            <div className="library-list">
              {filteredSaved.map((bm) => (
                <div key={bm.id} className="library-item-card">
                  <div className="library-item-main">
                    <div className="resource-badge-group">
                      <span className="resource-type-badge">{bm.contentType || 'academic'}</span>
                      <span className="meta-chip">📁 {bm.collectionName || 'All Saved'}</span>
                      {bm.categoryLabel && <span className="meta-chip">{bm.categoryLabel}</span>}
                    </div>
                    <h3><Link to={bm.detailRoute || `/resource/${bm.resourceId}`}>{bm.title}</Link></h3>
                    {bm.note && <div className="bookmark-note-box"><strong>Private Note:</strong> {bm.note}</div>}
                  </div>
                  <div className="library-item-actions">
                    <Link to={bm.detailRoute || `/resource/${bm.resourceId}`} className="btn-primary btn-sm">Open</Link>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() =>
                        setEditTarget({
                          item: { id: bm.itemId || bm.resourceId, title: bm.title, fileUrl: bm.fileUrl },
                          contentType: bm.contentType || 'academic',
                          collectionName: bm.targetCollection || 'resources',
                        })
                      }
                    >
                      Edit
                    </button>
                    <button type="button" className="btn-danger-outline btn-sm" onClick={() => removeBookmark(bm.id)}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'recent' && (
        recentViews.length === 0 ? <div className="modern-empty"><p>No recent views yet.</p></div> : (
          <div className="library-list">
            {recentViews.map((v, i) => (
              <div key={v.id + i} className="library-item-card">
                <div className="library-item-main">
                  <span className="resource-type-badge">{v.type}</span>
                  <h3>{v.title}</h3>
                  <p className="muted-text"><IconEye size={13} /> Viewed {new Date(v.timestamp).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'downloads' && (
        downloadHistory.length === 0 ? <div className="modern-empty"><p>No downloads recorded yet.</p></div> : (
          <div className="library-list">
            {downloadHistory.map((d, i) => (
              <div key={d.id + i} className="library-item-card">
                <div className="library-item-main">
                  <span className="resource-type-badge">{d.type}</span>
                  <h3>{d.title}</h3>
                  <p className="muted-text"><IconDownload size={13} /> Downloaded {new Date(d.timestamp).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <BookmarkModal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        item={editTarget?.item}
        contentType={editTarget?.contentType}
        collectionName={editTarget?.collectionName}
      />
    </div>
  );
}

export default Library;
