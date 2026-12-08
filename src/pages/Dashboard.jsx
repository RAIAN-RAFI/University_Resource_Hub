import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, deleteDoc, doc, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../utils/roles';
import ResourceCard from '../components/ResourceCard';
import BookmarkModal from '../components/BookmarkModal';

function Dashboard() {
  const { user, userProfile, role, bookmarksMap, unreadNotifications } = useAuth();

  const [myAcademic, setMyAcademic] = useState([]);
  const [myGeneral, setMyGeneral] = useState([]);
  const [myPapers, setMyPapers] = useState([]);
  const [myQuestions, setMyQuestions] = useState([]);
  const [activeTab, setActiveTab] = useState('academic');
  const [bookmarkTarget, setBookmarkTarget] = useState(null);

  const savedList = useMemo(() => Object.values(bookmarksMap), [bookmarksMap]);

  useEffect(() => {
    if (!user) return;
    const unsubs = [
      onSnapshot(query(collection(db, 'resources'), where('ownerId', '==', user.uid)), (s) =>
        setMyAcademic(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      , () => {}),
      onSnapshot(query(collection(db, 'generalResources'), where('ownerId', '==', user.uid)), (s) =>
        setMyGeneral(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      , () => {}),
      onSnapshot(query(collection(db, 'researchPapers'), where('ownerId', '==', user.uid)), (s) =>
        setMyPapers(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      , () => {}),
      onSnapshot(query(collection(db, 'queries'), where('askedById', '==', user.uid)), (s) =>
        setMyQuestions(s.docs.map((d) => ({ id: d.id, ...d.data() })))
      , () => {}),
    ];
    return () => unsubs.forEach((u) => u());
  }, [user]);

  const allMyContent = [...myAcademic, ...myGeneral, ...myPapers];
  const totalUploads = allMyContent.length;
  const totalDownloads = allMyContent.reduce((a, r) => a + Number(r.downloadCount || 0), 0);
  const totalViews = allMyContent.reduce((a, r) => a + Number(r.viewCount || 0), 0);
  const totalLikes = allMyContent.reduce((a, r) => a + Number(r.likeCount || 0), 0);
  const totalComments = allMyContent.reduce((a, r) => a + Number(r.commentCount || 0), 0);

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">STUDENT WORKSPACE · URH</span>
            <h1>{userProfile?.username || user?.displayName || 'Student'}&apos;s Dashboard</h1>
            <p>
              {userProfile?.faculty ? `${userProfile.faculty} · ${userProfile.department}` : 'Manage your academic uploads, general topics, research papers, and favorites.'}{' '}
              <span className={`role-pill-mini ${ROLE_META[role]?.badgeClass}`}>{ROLE_META[role]?.label}</span>
            </p>
          </div>
          <div className="heading-actions">
            <Link to="/upload" className="btn-primary">+ Upload Material</Link>
            <Link to="/notifications" className="btn-ghost">Notifications ({unreadNotifications})</Link>
            <Link to="/profile" className="btn-ghost">Profile</Link>
          </div>
        </div>
      </div>

      {/* OVERVIEW METRICS */}
      <div className="dashboard-kpi-grid">
        <div className="kpi-card"><span>Total Uploads</span><strong>{totalUploads}</strong><small>{myAcademic.length} Academic · {myGeneral.length} General · {myPapers.length} Papers</small></div>
        <div className="kpi-card"><span>Downloads Received</span><strong>{totalDownloads}</strong><small>{totalViews} views received</small></div>
        <div className="kpi-card"><span>Likes Received</span><strong>{totalLikes}</strong><small>{totalComments} comments received</small></div>
        <div className="kpi-card"><span>Favorites &amp; Q&amp;A</span><strong>{savedList.length}</strong><small>{myQuestions.length} questions asked</small></div>
      </div>

      <div className="discovery-tabs-bar">
        <div className="discovery-tabs">
          <button type="button" className={`discovery-tab ${activeTab === 'academic' ? 'active' : ''}`} onClick={() => setActiveTab('academic')}>
            My Academic ({myAcademic.length})
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'general' ? 'active' : ''}`} onClick={() => setActiveTab('general')}>
            My General ({myGeneral.length})
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'research' ? 'active' : ''}`} onClick={() => setActiveTab('research')}>
            My Research Papers ({myPapers.length})
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'favorites' ? 'active' : ''}`} onClick={() => setActiveTab('favorites')}>
            My Favorites ({savedList.length})
          </button>
          <button type="button" className={`discovery-tab ${activeTab === 'community' ? 'active' : ''}`} onClick={() => setActiveTab('community')}>
            My Questions ({myQuestions.length})
          </button>
        </div>
      </div>

      {activeTab === 'academic' && (
        myAcademic.length === 0 ? (
          <div className="modern-empty"><p>No academic resources uploaded yet.</p><Link to="/upload" className="btn-primary">Upload Academic Resource</Link></div>
        ) : (
          <div className="modern-resource-grid">
            {myAcademic.map((r) => (
              <ResourceCard
                key={r.id}
                resource={r}
                onBookmarkClick={setBookmarkTarget}
                onDelete={async (item) => {
                  if (window.confirm(`Delete "${item.title}"?`)) await deleteDoc(doc(db, 'resources', item.id));
                }}
              />
            ))}
          </div>
        )
      )}

      {activeTab === 'general' && (
        myGeneral.length === 0 ? (
          <div className="modern-empty"><p>No general resources uploaded yet.</p><Link to="/upload?area=general" className="btn-primary">Share General Resource</Link></div>
        ) : (
          <div className="library-list">
            {myGeneral.map((g) => (
              <div key={g.id} className="library-item-card">
                <div className="library-item-main">
                  <span className="resource-type-badge">{g.resourceType}</span>
                  <h3><Link to={`/general-resources?open=${g.id}`}>{g.title}</Link></h3>
                  <p className="muted-text">{g.topicName} · {g.viewCount || 0} views · {g.downloadCount || 0} downloads · {g.likeCount || 0} likes</p>
                </div>
                <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                  if (window.confirm('Delete this item?')) await deleteDoc(doc(db, 'generalResources', g.id));
                }}>Delete</button>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'research' && (
        myPapers.length === 0 ? (
          <div className="modern-empty"><p>No research papers shared yet.</p><Link to="/upload?area=research" className="btn-primary">Share Research Paper</Link></div>
        ) : (
          <div className="library-list">
            {myPapers.map((p) => (
              <div key={p.id} className="library-item-card">
                <div className="library-item-main">
                  <div className="resource-badge-group">
                    <span className="resource-type-badge type-book">{p.researchField}</span>
                    <span className="meta-chip">{p.verificationStatus || 'Unverified Submission'}</span>
                  </div>
                  <h3><Link to={`/research-papers/${p.id}`}>{p.title}</Link></h3>
                  <p className="muted-text">{p.viewCount || 0} views · {p.downloadCount || 0} downloads · {p.likeCount || 0} likes</p>
                </div>
                <Link to={`/research-papers/${p.id}`} className="btn-primary btn-sm">Open</Link>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'favorites' && (
        savedList.length === 0 ? (
          <div className="modern-empty"><p>No favorites saved yet.</p><Link to="/" className="btn-primary">Discover Resources</Link></div>
        ) : (
          <div className="library-list">
            {savedList.map((bm) => (
              <div key={bm.id} className="library-item-card">
                <div className="library-item-main">
                  <div className="resource-badge-group">
                    <span className="resource-type-badge">{bm.contentType || 'academic'}</span>
                    <span className="meta-chip">📁 {bm.collectionName || 'All Saved'}</span>
                  </div>
                  <h3><Link to={bm.detailRoute || `/resource/${bm.resourceId}`}>{bm.title}</Link></h3>
                </div>
                <Link to={bm.detailRoute || `/resource/${bm.resourceId}`} className="btn-primary btn-sm">Open</Link>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'community' && (
        myQuestions.length === 0 ? (
          <div className="modern-empty"><p>No questions asked yet.</p><Link to="/queries" className="btn-primary">Ask a Question</Link></div>
        ) : (
          <div className="qa-list">
            {myQuestions.map((q) => (
              <Link key={q.id} to={`/queries/${q.id}`} className="qa-card">
                <div className="qa-body-col">
                  <h3>{q.title}</h3>
                  <span className="muted-text">{q.answerCount || 0} answers · {q.isResolved ? 'Solved' : 'Open'}</span>
                </div>
              </Link>
            ))}
          </div>
        )
      )}

      <BookmarkModal
        isOpen={Boolean(bookmarkTarget)}
        onClose={() => setBookmarkTarget(null)}
        item={bookmarkTarget}
        contentType="academic"
        collectionName="resources"
      />
    </div>
  );
}

export default Dashboard;
