import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { DIFFICULTY_LEVELS, GENERAL_RESOURCE_TYPES } from '../data/academics';
import { canManageContent } from '../utils/roles';
import {
  calculatePopularityScore,
  recordDownload,
  recordView,
  toggleContentLike,
} from '../utils/interactions';
import BookmarkModal from '../components/BookmarkModal';
import ReportModal from '../components/ReportModal';
import PdfPreviewModal from '../components/PdfPreviewModal';
import CommentSection from '../components/CommentSection';
import {
  IconBookmark,
  IconDownload,
  IconEye,
  IconFlag,
  IconHeart,
  IconMessage,
  IconSearch,
  IconShieldCheck,
} from '../components/Icons';

function GeneralResources() {
  const { topicId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, userProfile, isAdmin, isSuspended, bookmarksMap, generalTopicsList } = useAuth();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [likedMap, setLikedMap] = useState({});

  const [activeItem, setActiveItem] = useState(null);
  const [bookmarkTarget, setBookmarkTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'generalResources'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((x) => x.status !== 'removed');
      setItems(list);
      setLoading(false);

      const openId = searchParams.get('open');
      if (openId) {
        const found = list.find((x) => x.id === openId);
        if (found) setActiveItem(found);
      }
    }, () => setLoading(false));
    return () => unsub();
  }, [searchParams]);

  useEffect(() => {
    if (!user || items.length === 0) return;
    const unsubs = items.map((item) =>
      onSnapshot(doc(db, 'generalResources', item.id, 'likes', user.uid), (snap) => {
        setLikedMap((prev) => ({ ...prev, [item.id]: snap.exists() }));
      }, () => {})
    );
    return () => unsubs.forEach((u) => u());
  }, [user, items]);

  const activeTopic = topicId
    ? generalTopicsList.find((t) => t.id === topicId || t.slug === topicId)
    : null;

  const filtered = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    const list = items.filter((r) => {
      const topicMatch =
        !activeTopic ||
        r.topicId === activeTopic.id ||
        r.topicName?.toLowerCase() === activeTopic.name.toLowerCase();
      const typeMatch = selectedType === 'All' || r.resourceType === selectedType;
      const diffMatch = !selectedDifficulty || r.difficulty === selectedDifficulty;
      const searchMatch =
        !s ||
        r.title?.toLowerCase().includes(s) ||
        r.description?.toLowerCase().includes(s) ||
        r.topicName?.toLowerCase().includes(s) ||
        r.subtopic?.toLowerCase().includes(s) ||
        (Array.isArray(r.tags) && r.tags.some((t) => t.toLowerCase().includes(s)));
      return topicMatch && typeMatch && diffMatch && searchMatch;
    });
    const sorted = [...list];
    if (sortBy === 'popular') sorted.sort((a, b) => calculatePopularityScore(b) - calculatePopularityScore(a));
    else if (sortBy === 'likes') sorted.sort((a, b) => Number(b.likeCount || 0) - Number(a.likeCount || 0));
    else if (sortBy === 'bookmarks') sorted.sort((a, b) => Number(b.bookmarkCount || 0) - Number(a.bookmarkCount || 0));
    else if (sortBy === 'downloads') sorted.sort((a, b) => Number(b.downloadCount || 0) - Number(a.downloadCount || 0));
    return sorted;
  }, [items, activeTopic, selectedType, selectedDifficulty, searchTerm, sortBy]);

  const handleOpenItem = (item) => {
    setActiveItem(item);
    recordView('generalResources', item.id, user?.uid || 'anon');
  };

  const handleLike = async (item) => {
    if (!user) return navigate('/login');
    if (isSuspended) return;
    await toggleContentLike({
      collectionName: 'generalResources',
      itemId: item.id,
      userId: user.uid,
      actorName: userProfile?.username || user.email,
      ownerId: item.ownerId,
      itemTitle: item.title,
      link: `/general-resources?open=${item.id}`,
    });
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.title}"?`)) return;
    await deleteDoc(doc(db, 'generalResources', item.id));
    if (activeItem?.id === item.id) setActiveItem(null);
  };

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/general-resources">General Resources</Link>
        {activeTopic && <><span>/</span><span>{activeTopic.name}</span></>}
      </div>

      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">SKILLS, TECH &amp; NON-SEMESTER LEARNING</span>
            <h1>{activeTopic ? `${activeTopic.icon} ${activeTopic.name}` : 'General Resources & Topics'}</h1>
            <p>
              {activeTopic
                ? activeTopic.description
                : 'Programming, Web Development, AI, Machine Learning, Cybersecurity, Design, Career & Freelancing materials — independent of faculty or semester.'}
            </p>
          </div>
          <Link to={user ? '/upload?area=general' : '/login'} className="btn-primary">
            + Share General Resource
          </Link>
        </div>
      </div>

      {/* TOPIC NAVIGATION CHIPS */}
      <div className="topic-grid-strip">
        <Link to="/general-resources" className={`topic-chip ${!activeTopic ? 'active' : ''}`}>
          All Topics ({items.length})
        </Link>
        {generalTopicsList.map((t) => {
          const count = items.filter((x) => x.topicId === t.id || x.topicName === t.name).length;
          return (
            <Link
              key={t.id}
              to={`/general-resources/${t.slug || t.id}`}
              className={`topic-chip ${activeTopic?.id === t.id ? 'active' : ''}`}
            >
              {t.icon} {t.name} ({count})
            </Link>
          );
        })}
      </div>

      {/* FILTER BAR */}
      <div className="filter-panel">
        <div className="qa-toolbar">
          <div className="modern-search-wrap" style={{ flex: 1 }}>
            <IconSearch size={18} />
            <input
              type="text"
              placeholder="Search general resources, topics, or tags..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select value={selectedDifficulty} onChange={(e) => setSelectedDifficulty(e.target.value)} className="compact-select">
            <option value="">All Difficulties</option>
            {DIFFICULTY_LEVELS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="compact-select">
            <option value="newest">Newest</option>
            <option value="popular">Most Popular</option>
            <option value="likes">Most Liked</option>
            <option value="bookmarks">Most Bookmarked</option>
            <option value="downloads">Most Downloaded</option>
          </select>
        </div>
        <div className="pills">
          {['All', ...GENERAL_RESOURCE_TYPES].map((t) => (
            <button
              key={t}
              type="button"
              className={`pill modern-pill ${selectedType === t ? 'active' : ''}`}
              onClick={() => setSelectedType(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* ACTIVE RESOURCE DETAIL & DISCUSSION */}
      {activeItem && (
        <div className="details-main-card" style={{ marginBottom: '26px' }}>
          <div className="split-card-head">
            <div className="resource-badge-group">
              <span className="resource-type-badge">{activeItem.resourceType}</span>
              <span className="meta-chip">{activeItem.topicName}</span>
              {activeItem.subtopic && <span className="meta-chip">{activeItem.subtopic}</span>}
              {activeItem.isVerified && <span className="verified-badge"><IconShieldCheck size={12} /> Verified</span>}
            </div>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => {
                setActiveItem(null);
                setSearchParams({});
              }}
            >
              Close Detail ×
            </button>
          </div>
          <h2>{activeItem.title}</h2>
          <p>{activeItem.description}</p>
          {activeItem.additionalNotes && <p className="muted-text">Notes: {activeItem.additionalNotes}</p>}

          <div className="details-actions-bar" style={{ marginBottom: '18px' }}>
            {(activeItem.fileUrl || activeItem.externalUrl) && (
              <>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    recordDownload('generalResources', activeItem, user?.uid || 'anon');
                    window.open(activeItem.fileUrl || activeItem.externalUrl, '_blank', 'noopener,noreferrer');
                  }}
                >
                  <IconDownload size={15} /> Open / Download
                </button>
                <button type="button" className="btn-ghost" onClick={() => setPreviewItem(activeItem)}>
                  <IconEye size={15} /> Preview
                </button>
              </>
            )}
            <button type="button" className={`like-pill-btn ${likedMap[activeItem.id] ? 'liked' : ''}`} onClick={() => handleLike(activeItem)}>
              <IconHeart size={14} filled={Boolean(likedMap[activeItem.id])} /> Like ({Number(activeItem.likeCount || 0)})
            </button>
            <button type="button" className="btn-ghost" onClick={() => (user ? setBookmarkTarget(activeItem) : navigate('/login'))}>
              <IconBookmark size={14} filled={Boolean(bookmarksMap[`general_${activeItem.id}`])} /> Favorite
            </button>
            <button type="button" className="btn-ghost" onClick={() => (user ? setReportTarget(activeItem) : navigate('/login'))}>
              <IconFlag size={14} /> Report
            </button>
          </div>

          <CommentSection
            parentCollection="generalResources"
            parentId={activeItem.id}
            parentOwnerId={activeItem.ownerId}
            parentTitle={activeItem.title}
            detailLink={`/general-resources?open=${activeItem.id}`}
          />
        </div>
      )}

      {loading ? (
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading general resources...</p></div>
      ) : filtered.length === 0 ? (
        <div className="modern-empty">
          <h3>No general resources found</h3>
          <Link to="/upload?area=general" className="btn-primary">Upload First Resource</Link>
        </div>
      ) : (
        <div className="modern-resource-grid">
          {filtered.map((item) => {
            const isLiked = Boolean(likedMap[item.id]);
            const isBookmarked = Boolean(bookmarksMap[`general_${item.id}`]);
            const canDel = canManageContent(userProfile, user?.uid, item) || isAdmin;
            return (
              <article key={item.id} className="modern-resource-card">
                <div className="resource-card-top">
                  <div className="resource-badge-group">
                    <span className="resource-type-badge">{item.resourceType}</span>
                    {item.isVerified && <span className="verified-badge"><IconShieldCheck size={12} /> Verified</span>}
                  </div>
                  <div className="resource-card-top-right">
                    <button type="button" className={`like-pill-btn ${isLiked ? 'liked' : ''}`} onClick={() => handleLike(item)}>
                      <IconHeart size={13} filled={isLiked} /> {Number(item.likeCount || 0)}
                    </button>
                    <button
                      type="button"
                      className={`bookmark-icon-btn ${isBookmarked ? 'saved' : ''}`}
                      onClick={() => (user ? setBookmarkTarget(item) : navigate('/login'))}
                    >
                      <IconBookmark size={14} filled={isBookmarked} />
                    </button>
                  </div>
                </div>

                <h3 className="card-title">{item.title}</h3>
                <p className="card-desc-excerpt">{item.description}</p>

                <div className="resource-badge-group">
                  <span className="meta-chip">{item.topicName}</span>
                  {item.subtopic && <span className="meta-chip">{item.subtopic}</span>}
                  {item.difficulty && <span className="meta-chip">{item.difficulty}</span>}
                </div>

                <div className="resource-engagement-row">
                  <span><IconEye size={13} /> {Number(item.viewCount || 0)}</span>
                  <span><IconDownload size={13} /> {Number(item.downloadCount || 0)}</span>
                  <span><IconMessage size={13} /> {Number(item.commentCount || 0)}</span>
                  <span><IconBookmark size={13} /> {Number(item.bookmarkCount || 0)}</span>
                </div>

                <div className="resource-card-footer">
                  <span className="muted-text">By <strong>{item.uploadedBy || 'Student'}</strong></span>
                  <div className="modern-card-actions">
                    <button type="button" className="btn-primary resource-view-button" onClick={() => handleOpenItem(item)}>
                      Open &amp; Discuss →
                    </button>
                    {canDel && (
                      <button type="button" className="btn-danger-outline btn-sm" onClick={() => handleDelete(item)}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BookmarkModal
        isOpen={Boolean(bookmarkTarget)}
        onClose={() => setBookmarkTarget(null)}
        item={bookmarkTarget}
        contentType="general"
        collectionName="generalResources"
      />
      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="general"
        targetId={reportTarget?.id || ''}
        targetTitle={reportTarget?.title || ''}
      />
      <PdfPreviewModal
        isOpen={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        fileUrl={previewItem?.fileUrl || previewItem?.externalUrl}
        title={previewItem?.title || ''}
        onDownload={() => {
          if (previewItem) {
            recordDownload('generalResources', previewItem, user?.uid || 'anon');
            window.open(previewItem.fileUrl || previewItem.externalUrl, '_blank', 'noopener,noreferrer');
          }
        }}
      />
    </div>
  );
}

export default GeneralResources;
