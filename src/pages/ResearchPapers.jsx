import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  formatRelativeTime,
  recordDownload,
  toggleContentLike,
} from '../utils/interactions';
import BookmarkModal from '../components/BookmarkModal';
import ReportModal from '../components/ReportModal';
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

function ResearchPapers() {
  const navigate = useNavigate();
  const { user, userProfile, isSuspended, bookmarksMap, researchFieldsList } = useAuth();

  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [likedMap, setLikedMap] = useState({});

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedField, setSelectedField] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSource, setSelectedSource] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const [bookmarkTarget, setBookmarkTarget] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'researchPapers'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setPapers(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => p.status !== 'removed'));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || papers.length === 0) return;
    const unsubs = papers.map((p) =>
      onSnapshot(doc(db, 'researchPapers', p.id, 'likes', user.uid), (snap) => {
        setLikedMap((prev) => ({ ...prev, [p.id]: snap.exists() }));
      }, () => {})
    );
    return () => unsubs.forEach((u) => u());
  }, [user, papers]);

  const fieldObj = researchFieldsList.find((f) => f.name === selectedField);
  const availableTopics = fieldObj?.topics || [];

  const filtered = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    const list = papers.filter((p) => {
      const mField = !selectedField || p.researchField === selectedField;
      const mTopic = !selectedTopic || p.researchTopic === selectedTopic;
      const mYear = !selectedYear || String(p.publicationYear || '') === selectedYear;
      const mSrc = !selectedSource || p.sourceType === selectedSource;
      const mSearch =
        !s ||
        p.title?.toLowerCase().includes(s) ||
        p.abstract?.toLowerCase().includes(s) ||
        p.authors?.toLowerCase().includes(s) ||
        p.researchField?.toLowerCase().includes(s) ||
        p.researchTopic?.toLowerCase().includes(s) ||
        (Array.isArray(p.keywords) && p.keywords.some((k) => k.toLowerCase().includes(s)));
      return mField && mTopic && mYear && mSrc && mSearch;
    });
    const sorted = [...list];
    if (sortBy === 'viewed') sorted.sort((a, b) => Number(b.viewCount || 0) - Number(a.viewCount || 0));
    else if (sortBy === 'downloaded') sorted.sort((a, b) => Number(b.downloadCount || 0) - Number(a.downloadCount || 0));
    else if (sortBy === 'liked') sorted.sort((a, b) => Number(b.likeCount || 0) - Number(a.likeCount || 0));
    else if (sortBy === 'discussed') sorted.sort((a, b) => Number(b.commentCount || 0) - Number(a.commentCount || 0));
    return sorted;
  }, [papers, selectedField, selectedTopic, selectedYear, selectedSource, searchTerm, sortBy]);

  const handleLike = async (paper) => {
    if (!user) return navigate('/login');
    if (isSuspended) return;
    await toggleContentLike({
      collectionName: 'researchPapers',
      itemId: paper.id,
      userId: user.uid,
      actorName: userProfile?.username || user.email,
      ownerId: paper.ownerId,
      itemTitle: paper.title,
      link: `/research-papers/${paper.id}`,
    });
  };

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span> <span>Research Library</span>
      </div>

      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">RESEARCH FIELDS → TOPICS → PAPERS</span>
            <h1>📑 Research Library</h1>
            <p>
              Share, discover, and discuss preprints and academic papers across disciplines. Admin verification confirms metadata &amp; source (not peer review).
            </p>
          </div>
          <Link to={user ? '/upload?area=research' : '/login'} className="btn-primary">
            + Share Research Paper
          </Link>
        </div>
      </div>

      <div className="filter-panel">
        <div className="qa-toolbar">
          <div className="modern-search-wrap" style={{ flex: 1 }}>
            <IconSearch size={18} />
            <input
              type="text"
              placeholder="Search title, authors, abstract, or keywords..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="compact-select">
            <option value="newest">Newest</option>
            <option value="viewed">Most Viewed</option>
            <option value="downloaded">Most Downloaded</option>
            <option value="liked">Most Liked</option>
            <option value="discussed">Most Discussed</option>
          </select>
        </div>

        <div className="modern-filters-4">
          <label className="filter-field">
            <span>RESEARCH FIELD</span>
            <select value={selectedField} onChange={(e) => { setSelectedField(e.target.value); setSelectedTopic(''); }}>
              <option value="">All Research Fields</option>
              {researchFieldsList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>TOPIC</span>
            <select value={selectedTopic} onChange={(e) => setSelectedTopic(e.target.value)} disabled={!selectedField}>
              <option value="">{selectedField ? 'All Topics' : 'Select Field First'}</option>
              {availableTopics.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>PUBLICATION YEAR</span>
            <input type="number" placeholder="e.g. 2025" value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} />
          </label>
          <label className="filter-field">
            <span>SOURCE TYPE</span>
            <select value={selectedSource} onChange={(e) => setSelectedSource(e.target.value)}>
              <option value="">PDF &amp; External Link</option>
              <option value="pdf">PDF Upload</option>
              <option value="link">External Link</option>
            </select>
          </label>
        </div>
      </div>

      {loading ? (
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading research papers...</p></div>
      ) : filtered.length === 0 ? (
        <div className="modern-empty">
          <h3>No research papers match your criteria</h3>
          <Link to="/upload?area=research" className="btn-primary">Share Research Paper</Link>
        </div>
      ) : (
        <div className="qa-list">
          {filtered.map((paper) => {
            const isLiked = Boolean(likedMap[paper.id]);
            const isBookmarked = Boolean(bookmarksMap[`research_${paper.id}`]);
            const verStatus = paper.verificationStatus || 'Unverified Submission';

            return (
              <article key={paper.id} className="paper-list-card">
                <div className="paper-card-head">
                  <div className="resource-badge-group">
                    <span className="resource-type-badge type-book">{paper.researchField}</span>
                    {paper.researchTopic && <span className="meta-chip">{paper.researchTopic}</span>}
                    <span className="meta-chip">{paper.sourceType === 'link' ? '🔗 External Link' : '📄 PDF'}</span>
                    <span className={`status-badge ${verStatus === 'Admin Verified' ? 'status-approved' : verStatus === 'Under Review' ? 'status-pending' : ''}`}>
                      {verStatus === 'Admin Verified' && <IconShieldCheck size={12} />} {verStatus}
                    </span>
                  </div>
                  {paper.publicationYear && <span className="meta-chip">{paper.publicationYear}</span>}
                </div>

                <h3><Link to={`/research-papers/${paper.id}`}>{paper.title}</Link></h3>
                <p className="paper-authors">Authors: <strong>{paper.authors}</strong></p>
                <p className="qa-excerpt">{paper.abstract}</p>

                <div className="paper-card-footer">
                  <div className="resource-engagement-row">
                    <span><IconEye size={13} /> {Number(paper.viewCount || 0)}</span>
                    <span><IconDownload size={13} /> {Number(paper.downloadCount || 0)}</span>
                    <span><IconHeart size={13} /> {Number(paper.likeCount || 0)}</span>
                    <span><IconMessage size={13} /> {Number(paper.commentCount || 0)}</span>
                    <span className="muted-text">Uploaded by {paper.uploadedBy} · {formatRelativeTime(paper.createdAt)}</span>
                  </div>

                  <div className="modern-card-actions">
                    <Link to={`/research-papers/${paper.id}`} className="btn-primary btn-sm">Read / Preview</Link>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        recordDownload('researchPapers', paper, user?.uid || 'anon');
                        window.open(paper.fileUrl || paper.externalUrl, '_blank', 'noopener,noreferrer');
                      }}
                    >
                      <IconDownload size={13} /> {paper.sourceType === 'link' ? 'Open Link' : 'PDF'}
                    </button>
                    <button type="button" className={`like-pill-btn ${isLiked ? 'liked' : ''}`} onClick={() => handleLike(paper)}>
                      <IconHeart size={13} filled={isLiked} />
                    </button>
                    <button
                      type="button"
                      className={`bookmark-icon-btn ${isBookmarked ? 'saved' : ''}`}
                      onClick={() => (user ? setBookmarkTarget(paper) : navigate('/login'))}
                    >
                      <IconBookmark size={14} filled={isBookmarked} />
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => (user ? setReportTarget(paper) : navigate('/login'))}
                    >
                      <IconFlag size={13} />
                    </button>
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
        contentType="research"
        collectionName="researchPapers"
      />
      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType="research"
        targetId={reportTarget?.id || ''}
        targetTitle={reportTarget?.title || ''}
      />
    </div>
  );
}

export default ResearchPapers;
