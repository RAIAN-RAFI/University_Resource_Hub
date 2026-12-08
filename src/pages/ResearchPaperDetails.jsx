import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { collection, deleteDoc, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { canManageContent } from '../utils/roles';
import { recordDownload, recordView, toggleContentLike } from '../utils/interactions';
import { logAdminAction } from '../utils/notifications';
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
  IconShieldCheck,
} from '../components/Icons';

function ResearchPaperDetails() {
  const { paperId } = useParams();
  const navigate = useNavigate();
  const { user, userProfile, isAdmin, isSuspended, bookmarksMap } = useAuth();

  const [paper, setPaper] = useState(null);
  const [allPapers, setAllPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);

  const [showBookmark, setShowBookmark] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const viewedRef = useRef(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'researchPapers', paperId), (snap) => {
      if (snap.exists()) {
        const data = { id: snap.id, ...snap.data() };
        setPaper(data);
        if (!viewedRef.current) {
          viewedRef.current = true;
          recordView('researchPapers', paperId, user?.uid || 'anon');
        }
      } else {
        setPaper(null);
      }
      setLoading(false);
    });

    const unsubAll = onSnapshot(collection(db, 'researchPapers'), (snap) => {
      setAllPapers(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});

    return () => {
      unsub();
      unsubAll();
    };
  }, [paperId, user?.uid]);

  useEffect(() => {
    if (!user || !paperId) return;
    const unsub = onSnapshot(doc(db, 'researchPapers', paperId, 'likes', user.uid), (snap) => {
      setLiked(snap.exists());
    }, () => {});
    return () => unsub();
  }, [user, paperId]);

  const relatedPapers = useMemo(() => {
    if (!paper) return [];
    return allPapers
      .filter(
        (p) =>
          p.id !== paper.id &&
          p.status !== 'removed' &&
          (p.researchField === paper.researchField || p.researchTopic === paper.researchTopic)
      )
      .slice(0, 3);
  }, [allPapers, paper]);

  if (loading) {
    return (
      <div className="page-shell">
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading research paper...</p></div>
      </div>
    );
  }

  if (!paper) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>Research paper not found</h2>
          <Link to="/research-papers" className="btn-primary">Back to Research Library</Link>
        </div>
      </div>
    );
  }

  const fileOrLink = paper.fileUrl || paper.externalUrl;
  const verStatus = paper.verificationStatus || 'Unverified Submission';
  const isBookmarked = Boolean(bookmarksMap[`research_${paper.id}`]);
  const canDelete = canManageContent(userProfile, user?.uid, paper) || isAdmin;

  const handleAdminVerify = async (nextStatus) => {
    if (!isAdmin) return;
    await updateDoc(doc(db, 'researchPapers', paper.id), { verificationStatus: nextStatus });
    await logAdminAction({
      adminId: user.uid,
      adminName: userProfile?.username || user.email,
      action: 'VERIFY_RESEARCH_PAPER',
      targetType: 'researchPapers',
      targetId: paper.id,
      details: `Set "${paper.title}" verification to ${nextStatus}`,
    });
  };

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/research-papers">Research Library</Link> <span>/</span>
        <span>{paper.researchField}</span>
      </div>

      <div className="details-main-card">
        <div className="details-top-badges">
          <span className="resource-type-badge type-book">{paper.researchField}</span>
          {paper.researchTopic && <span className="meta-chip">{paper.researchTopic}</span>}
          <span className={`status-badge ${verStatus === 'Admin Verified' ? 'status-approved' : verStatus === 'Under Review' ? 'status-pending' : ''}`}>
            {verStatus === 'Admin Verified' && <IconShieldCheck size={12} />} {verStatus}
          </span>
        </div>

        <h1>{paper.title}</h1>
        <p className="paper-authors"><strong>Authors:</strong> {paper.authors}</p>

        <div className="abstract-box">
          <strong>Abstract</strong>
          <p>{paper.abstract}</p>
        </div>

        <div className="details-meta-grid">
          {paper.publicationYear && <div><strong>Publication Year:</strong> {paper.publicationYear}</div>}
          {paper.journalName && <div><strong>Journal:</strong> {paper.journalName}</div>}
          {paper.conferenceName && <div><strong>Conference:</strong> {paper.conferenceName}</div>}
          {paper.doi && <div><strong>DOI:</strong> {paper.doi}</div>}
          {paper.publisher && <div><strong>Publisher:</strong> {paper.publisher}</div>}
          {paper.language && <div><strong>Language:</strong> {paper.language}</div>}
          {paper.methodology && <div><strong>Methodology:</strong> {paper.methodology}</div>}
          <div>
            <strong>Uploaded by:</strong>{' '}
            {paper.ownerId ? <Link to={`/profile/${paper.ownerId}`}>{paper.uploadedBy}</Link> : paper.uploadedBy}
          </div>
        </div>

        {paper.citationInfo && (
          <div className="citation-box">
            <strong>Citation:</strong> <code>{paper.citationInfo}</code>
          </div>
        )}

        {Array.isArray(paper.keywords) && paper.keywords.length > 0 && (
          <div className="tags-row">
            {paper.keywords.map((k) => <span key={k} className="tag-chip">#{k}</span>)}
          </div>
        )}

        <div className="details-counters-bar">
          <span><IconEye size={15} /> {Number(paper.viewCount || 0)} Views</span>
          <span><IconDownload size={15} /> {Number(paper.downloadCount || 0)} Downloads</span>
          <span><IconHeart size={15} /> {Number(paper.likeCount || 0)} Likes</span>
          <span><IconBookmark size={15} /> {Number(paper.bookmarkCount || 0)} Favorites</span>
        </div>

        <div className="details-actions-bar">
          {fileOrLink && (
            <>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  recordDownload('researchPapers', paper, user?.uid || 'anon');
                  window.open(fileOrLink, '_blank', 'noopener,noreferrer');
                }}
              >
                <IconDownload size={15} /> {paper.sourceType === 'link' ? 'Open External Paper Link' : 'Download PDF'}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setShowPreview(true)}>
                <IconEye size={15} /> Preview Paper
              </button>
            </>
          )}

          <button
            type="button"
            className={`like-pill-btn ${liked ? 'liked' : ''}`}
            onClick={() => {
              if (!user) return navigate('/login');
              if (isSuspended) return;
              toggleContentLike({
                collectionName: 'researchPapers',
                itemId: paper.id,
                userId: user.uid,
                actorName: userProfile?.username || user.email,
                ownerId: paper.ownerId,
                itemTitle: paper.title,
                link: `/research-papers/${paper.id}`,
              });
            }}
          >
            <IconHeart size={14} filled={liked} /> Like ({Number(paper.likeCount || 0)})
          </button>

          <button
            type="button"
            className={`btn-ghost ${isBookmarked ? 'btn-saved' : ''}`}
            onClick={() => (user ? setShowBookmark(true) : navigate('/login'))}
          >
            <IconBookmark size={15} filled={isBookmarked} /> {isBookmarked ? 'Favorited' : 'Add to Favorites'}
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => (user ? setShowReport(true) : navigate('/login'))}
          >
            <IconFlag size={14} /> Report
          </button>

          {isAdmin && (
            <select
              value={verStatus}
              onChange={(e) => handleAdminVerify(e.target.value)}
              className="compact-select"
              aria-label="Admin verification status"
            >
              <option value="Unverified Submission">Unverified Submission</option>
              <option value="Under Review">Under Review</option>
              <option value="Admin Verified">Admin Verified</option>
            </select>
          )}

          {canDelete && (
            <button
              type="button"
              className="btn-danger-outline"
              onClick={async () => {
                if (!window.confirm('Delete this research paper?')) return;
                await deleteDoc(doc(db, 'researchPapers', paper.id));
                navigate('/research-papers');
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      <CommentSection
        parentCollection="researchPapers"
        parentId={paper.id}
        parentOwnerId={paper.ownerId}
        parentTitle={paper.title}
        detailLink={`/research-papers/${paper.id}`}
      />

      {relatedPapers.length > 0 && (
        <section className="hierarchy-section">
          <h2>Related Research Papers</h2>
          <div className="modern-resource-grid">
            {relatedPapers.map((rp) => (
              <article key={rp.id} className="modern-resource-card">
                <span className="resource-type-badge type-book">{rp.researchField}</span>
                <h3 className="card-title"><Link to={`/research-papers/${rp.id}`}>{rp.title}</Link></h3>
                <p className="muted-text">{rp.authors}</p>
                <Link to={`/research-papers/${rp.id}`} className="btn-primary resource-view-button">View Paper →</Link>
              </article>
            ))}
          </div>
        </section>
      )}

      <BookmarkModal
        isOpen={showBookmark}
        onClose={() => setShowBookmark(false)}
        item={paper}
        contentType="research"
        collectionName="researchPapers"
      />
      <ReportModal
        isOpen={showReport}
        onClose={() => setShowReport(false)}
        targetType="research"
        targetId={paper.id}
        targetTitle={paper.title}
      />
      <PdfPreviewModal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        fileUrl={fileOrLink}
        title={paper.title}
        onDownload={() => {
          recordDownload('researchPapers', paper, user?.uid || 'anon');
          window.open(fileOrLink, '_blank', 'noopener,noreferrer');
        }}
      />
    </div>
  );
}

export default ResearchPaperDetails;
