import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { canManageContent } from '../utils/roles';
import { recordDownload, recordView, toggleContentLike } from '../utils/interactions';
import { createNotification, logAdminAction } from '../utils/notifications';
import BookmarkModal from '../components/BookmarkModal';
import ReportModal from '../components/ReportModal';
import PdfPreviewModal from '../components/PdfPreviewModal';
import CommentSection from '../components/CommentSection';
import ResourceCard from '../components/ResourceCard';
import {
  IconBookmark,
  IconDownload,
  IconEye,
  IconFlag,
  IconHeart,
  IconShieldCheck,
} from '../components/Icons';

function ResourceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, userProfile, isAdmin, isSuspended, bookmarksMap } = useAuth();

  const [resource, setResource] = useState(null);
  const [allResources, setAllResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);

  const [userRating, setUserRating] = useState(0);
  const [selectedRating, setSelectedRating] = useState(0);
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingMessage, setRatingMessage] = useState('');

  const [showBookmark, setShowBookmark] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [bookmarkCardTarget, setBookmarkCardTarget] = useState(null);

  const viewRecorded = useRef(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'resources', id), (snap) => {
      if (snap.exists()) {
        const data = { id: snap.id, ...snap.data() };
        setResource(data);
        if (!viewRecorded.current) {
          viewRecorded.current = true;
          recordView('resources', id, user?.uid || 'anon');
        }
      } else {
        setResource(null);
      }
      setLoading(false);
    });

    const unsubAll = onSnapshot(collection(db, 'resources'), (snap) => {
      setAllResources(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});

    return () => {
      unsub();
      unsubAll();
    };
  }, [id, user?.uid]);

  useEffect(() => {
    if (!user || !id) return;
    const unsubLike = onSnapshot(doc(db, 'resources', id, 'likes', user.uid), (snap) => {
      setLiked(snap.exists());
    }, () => {});

    getDoc(doc(db, 'resources', id, 'ratings', user.uid))
      .then((snap) => {
        if (snap.exists()) {
          setUserRating(snap.data().rating);
          setSelectedRating(snap.data().rating);
        }
      })
      .catch(() => {});

    return () => unsubLike();
  }, [user, id]);

  const relatedList = useMemo(() => {
    if (!resource) return [];
    return allResources
      .filter(
        (r) =>
          r.id !== resource.id &&
          r.status !== 'removed' &&
          r.type !== 'Request / Query' &&
          r.department === resource.department
      )
      .slice(0, 3);
  }, [allResources, resource]);

  const handleRatingSubmit = async () => {
    if (!user || isSuspended) return;
    if (selectedRating < 1 || selectedRating > 5) {
      setRatingMessage('Select a rating from 1 to 5.');
      return;
    }
    setSubmittingRating(true);
    setRatingMessage('');
    try {
      const resourceRef = doc(db, 'resources', id);
      const ratingRef = doc(db, 'resources', id, 'ratings', user.uid);
      await runTransaction(db, async (tx) => {
        const resSnap = await tx.get(resourceRef);
        if (!resSnap.exists()) throw new Error('Resource missing');
        const ratSnap = await tx.get(ratingRef);
        const data = resSnap.data();
        const oldSum = Number(data.ratingSum || 0);
        const oldCount = Number(data.ratingCount || 0);
        const newSum = ratSnap.exists()
          ? oldSum - Number(ratSnap.data().rating || 0) + selectedRating
          : oldSum + selectedRating;
        const newCount = ratSnap.exists() ? oldCount : oldCount + 1;
        tx.update(resourceRef, { ratingSum: newSum, ratingCount: newCount });
        tx.set(ratingRef, {
          rating: selectedRating,
          userId: user.uid,
          updatedAt: serverTimestamp(),
        });
      });
      setUserRating(selectedRating);
      setRatingMessage('Rating saved!');
    } catch (err) {
      setRatingMessage('Error: ' + err.message);
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleToggleVerify = async () => {
    if (!isAdmin || !resource) return;
    const next = !resource.isVerified;
    await updateDoc(doc(db, 'resources', resource.id), { isVerified: next });
    await logAdminAction({
      adminId: user.uid,
      adminName: userProfile?.username || user.email,
      action: next ? 'VERIFY_RESOURCE' : 'UNVERIFY_RESOURCE',
      targetType: 'resources',
      targetId: resource.id,
      details: `${next ? 'Verified' : 'Unverified'} "${resource.title}"`,
    });
    if (next && resource.ownerId && resource.ownerId !== user.uid) {
      await createNotification({
        recipientId: resource.ownerId,
        type: 'verified',
        title: 'Resource Verified by Admin',
        message: `"${resource.title}" is now marked Admin Verified!`,
        link: `/resource/${resource.id}`,
      });
    }
  };

  if (loading) {
    return (
      <div className="page-shell">
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading resource...</p></div>
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>Resource not found</h2>
          <Link to="/" className="btn-primary">Return Home</Link>
        </div>
      </div>
    );
  }

  const ratingSum = Number(resource.ratingSum || 0);
  const ratingCount = Number(resource.ratingCount || 0);
  const averageRating = ratingCount > 0 ? (ratingSum / ratingCount).toFixed(1) : '0.0';
  const isBookmarked = Boolean(bookmarksMap[resource.id]);
  const canDelete = canManageContent(userProfile, user?.uid, resource) || isAdmin;
  const targetUrl = resource.fileUrl || resource.externalUrl;

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/faculties">Faculties</Link> <span>/</span>
        {resource.faculty && <><span>{resource.faculty}</span> <span>/</span></>}
        {resource.department && <><span>{resource.department}</span> <span>/</span></>}
        <span>{resource.title}</span>
      </div>

      <div className="details-main-card">
        <div className="details-top-badges">
          <span className="resource-type-badge">{resource.type || resource.resourceType || 'Resource'}</span>
          {resource.isVerified && <span className="verified-badge"><IconShieldCheck size={13} /> Admin Verified</span>}
          {resource.studyYearLabel && <span className="meta-chip">{resource.studyYearLabel}</span>}
          {resource.semesterLabel && <span className="meta-chip">{resource.semesterLabel}</span>}
        </div>

        <h1>{resource.title}</h1>
        {resource.description && <p className="details-description">{resource.description}</p>}

        <div className="details-meta-grid">
          <div><strong>Faculty:</strong> {resource.faculty || 'Not specified'}</div>
          <div><strong>Department:</strong> {resource.department || 'Not specified'}</div>
          <div><strong>Academic Year:</strong> {resource.studyYearLabel || resource.studyYear || 'Not specified'}</div>
          <div><strong>Semester:</strong> {resource.semesterLabel || resource.semesterId || 'Not specified'}</div>
          <div><strong>Format:</strong> {resource.fileFormat || 'FILE / LINK'}</div>
          <div>
            <strong>Shared by:</strong>{' '}
            {resource.ownerId ? <Link to={`/profile/${resource.ownerId}`}>{resource.uploadedBy}</Link> : resource.uploadedBy}
          </div>
        </div>

        {Array.isArray(resource.tags) && resource.tags.length > 0 && (
          <div className="tags-row">
            {resource.tags.map((t) => <span key={t} className="tag-chip">#{t}</span>)}
          </div>
        )}

        <div className="details-counters-bar">
          <span><IconEye size={15} /> {Number(resource.viewCount || 0)} Views</span>
          <span><IconDownload size={15} /> {Number(resource.downloadCount || 0)} Downloads</span>
          <span><IconHeart size={15} /> {Number(resource.likeCount || 0)} Likes</span>
          <span><IconBookmark size={15} /> {Number(resource.bookmarkCount || 0)} Favorites</span>
          <span>★ {averageRating} ({ratingCount})</span>
        </div>

        <div className="details-actions-bar">
          {targetUrl && (
            <>
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  recordDownload('resources', resource, user?.uid || 'anon');
                  window.open(targetUrl, '_blank', 'noopener,noreferrer');
                }}
              >
                <IconDownload size={15} /> Download / Open
              </button>
              <button type="button" className="btn-ghost" onClick={() => setShowPreview(true)}>
                <IconEye size={15} /> Preview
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
                collectionName: 'resources',
                itemId: resource.id,
                userId: user.uid,
                actorName: userProfile?.username || user.email,
                ownerId: resource.ownerId,
                itemTitle: resource.title,
                link: `/resource/${resource.id}`,
              });
            }}
          >
            <IconHeart size={14} filled={liked} /> Like ({Number(resource.likeCount || 0)})
          </button>

          <button
            type="button"
            className={`btn-ghost ${isBookmarked ? 'btn-saved' : ''}`}
            onClick={() => (user ? setShowBookmark(true) : navigate('/login'))}
          >
            <IconBookmark size={15} filled={isBookmarked} /> {isBookmarked ? 'Favorited' : 'Favorite'}
          </button>

          <button type="button" className="btn-ghost" onClick={() => (user ? setShowReport(true) : navigate('/login'))}>
            <IconFlag size={14} /> Report
          </button>

          {isAdmin && (
            <button type="button" className="btn-ghost" onClick={handleToggleVerify}>
              <IconShieldCheck size={14} /> {resource.isVerified ? 'Unverify' : 'Verify Resource'}
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              className="btn-danger-outline"
              onClick={async () => {
                if (!window.confirm('Delete this resource?')) return;
                await deleteDoc(doc(db, 'resources', resource.id));
                navigate('/');
              }}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {/* RATINGS */}
      <div className="details-section-card">
        <h2>⭐ Ratings ({averageRating} / 5)</h2>
        {user ? (
          <div className="rating-interactive">
            <div className="stars-row">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} type="button" className={`star-btn ${star <= selectedRating ? 'lit' : ''}`} onClick={() => setSelectedRating(star)}>
                  ★
                </button>
              ))}
            </div>
            <button type="button" className="btn-primary btn-sm" onClick={handleRatingSubmit} disabled={submittingRating || isSuspended}>
              {submittingRating ? 'Saving...' : userRating > 0 ? 'Update Rating' : 'Submit Rating'}
            </button>
            {ratingMessage && <span className="muted-text" style={{ marginLeft: '10px' }}>{ratingMessage}</span>}
          </div>
        ) : (
          <button type="button" className="btn-primary btn-sm" onClick={() => navigate('/login')}>Sign in to Rate</button>
        )}
      </div>

      {/* THREADED COMMENTS */}
      <CommentSection
        parentCollection="resources"
        parentId={resource.id}
        parentOwnerId={resource.ownerId}
        parentTitle={resource.title}
        detailLink={`/resource/${resource.id}`}
      />

      {relatedList.length > 0 && (
        <section className="hierarchy-section">
          <h2>Related Department Resources</h2>
          <div className="modern-resource-grid">
            {relatedList.map((r) => (
              <ResourceCard key={r.id} resource={r} onBookmarkClick={setBookmarkCardTarget} />
            ))}
          </div>
        </section>
      )}

      <BookmarkModal
        isOpen={showBookmark || Boolean(bookmarkCardTarget)}
        onClose={() => {
          setShowBookmark(false);
          setBookmarkCardTarget(null);
        }}
        item={bookmarkCardTarget || resource}
        contentType="academic"
        collectionName="resources"
      />
      <ReportModal
        isOpen={showReport}
        onClose={() => setShowReport(false)}
        targetType="academic"
        targetId={resource.id}
        targetTitle={resource.title}
      />
      <PdfPreviewModal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        fileUrl={targetUrl}
        title={resource.title}
        onDownload={() => {
          recordDownload('resources', resource, user?.uid || 'anon');
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }}
      />
    </div>
  );
}

export default ResourceDetails;
