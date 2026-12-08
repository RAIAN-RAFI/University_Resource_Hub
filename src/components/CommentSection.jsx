import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { canManageContent } from '../utils/roles';
import { createNotification } from '../utils/notifications';
import { formatRelativeTime } from '../utils/interactions';
import ReportModal from './ReportModal';
import { IconFlag, IconHeart, IconMessage } from './Icons';

/**
 * Reusable Comments + 1-Level Threaded Replies + Comment/Reply Likes + Reporting
 * Works across Academic Resources (`resources`), General Resources (`generalResources`),
 * Research Papers (`researchPapers`), and Announcements (`announcements`).
 */
function CommentSection({
  parentCollection,
  parentId,
  parentOwnerId = '',
  parentTitle = '',
  detailLink = '/',
}) {
  const { user, userProfile, isAdmin, isSuspended } = useAuth();
  const navigate = useNavigate();

  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  const [replyTargetId, setReplyTargetId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [expandedReplies, setExpandedReplies] = useState({});
  const [repliesByComment, setRepliesByComment] = useState({});
  const [likedComments, setLikedComments] = useState({});

  const [reportTarget, setReportTarget] = useState(null);

  const actorName = userProfile?.username || user?.displayName || user?.email || 'Student';

  useEffect(() => {
    if (!parentCollection || !parentId) return;
    const q = query(
      collection(db, parentCollection, parentId, 'comments'),
      orderBy('createdAt', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setComments(list);
    }, () => {});
    return () => unsub();
  }, [parentCollection, parentId]);

  // Listen to replies & user likes for visible comments
  useEffect(() => {
    if (!parentCollection || !parentId || comments.length === 0) return;
    const unsubs = [];

    comments.forEach((c) => {
      const rQ = query(
        collection(db, parentCollection, parentId, 'comments', c.id, 'replies'),
        orderBy('createdAt', 'asc')
      );
      unsubs.push(
        onSnapshot(rQ, (snap) => {
          setRepliesByComment((prev) => ({
            ...prev,
            [c.id]: snap.docs.map((d) => ({ id: d.id, ...d.data() })),
          }));
        }, () => {})
      );

      if (user) {
        unsubs.push(
          onSnapshot(
            doc(db, parentCollection, parentId, 'comments', c.id, 'likes', user.uid),
            (snap) => {
              setLikedComments((prev) => ({ ...prev, [c.id]: snap.exists() }));
            },
            () => {}
          )
        );
      }
    });

    return () => unsubs.forEach((u) => u());
  }, [parentCollection, parentId, comments, user]);

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!user || isSuspended || !commentText.trim()) return;
    setPosting(true);
    try {
      await addDoc(collection(db, parentCollection, parentId, 'comments'), {
        text: commentText.trim(),
        user: actorName,
        userId: user.uid,
        likeCount: 0,
        replyCount: 0,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, parentCollection, parentId), { commentCount: increment(1) }).catch(() => {});

      if (parentOwnerId && parentOwnerId !== user.uid) {
        await createNotification({
          recipientId: parentOwnerId,
          type: 'comment',
          title: 'New comment on your resource',
          message: `${actorName} commented on "${parentTitle}".`,
          link: detailLink,
          actorName,
          dedupeKey: `comment_${parentCollection}_${parentId}_${user.uid}`,
        });
      }
      setCommentText('');
    } catch (err) {
      alert('Could not post comment: ' + err.message);
    } finally {
      setPosting(false);
    }
  };

  const handlePostReply = async (e, parentComment) => {
    e.preventDefault();
    if (!user || isSuspended || !replyText.trim()) return;
    try {
      await addDoc(
        collection(db, parentCollection, parentId, 'comments', parentComment.id, 'replies'),
        {
          text: replyText.trim(),
          user: actorName,
          userId: user.uid,
          likeCount: 0,
          createdAt: serverTimestamp(),
        }
      );
      await updateDoc(doc(db, parentCollection, parentId, 'comments', parentComment.id), {
        replyCount: increment(1),
      }).catch(() => {});

      if (parentComment.userId && parentComment.userId !== user.uid) {
        await createNotification({
          recipientId: parentComment.userId,
          type: 'reply',
          title: 'New reply to your comment',
          message: `${actorName} replied to your comment on "${parentTitle}".`,
          link: detailLink,
          actorName,
        });
      }

      setReplyText('');
      setReplyTargetId(null);
      setExpandedReplies((prev) => ({ ...prev, [parentComment.id]: true }));
    } catch (err) {
      alert('Could not post reply: ' + err.message);
    }
  };

  const handleToggleCommentLike = async (comment) => {
    if (!user) return navigate('/login');
    if (isSuspended) return;

    const cRef = doc(db, parentCollection, parentId, 'comments', comment.id);
    const lRef = doc(db, parentCollection, parentId, 'comments', comment.id, 'likes', user.uid);
    await runTransaction(db, async (tx) => {
      const cSnap = await tx.get(cRef);
      if (!cSnap.exists()) return;
      const lSnap = await tx.get(lRef);
      const count = Number(cSnap.data().likeCount || 0);
      if (lSnap.exists()) {
        tx.delete(lRef);
        tx.update(cRef, { likeCount: Math.max(0, count - 1) });
      } else {
        tx.set(lRef, { userId: user.uid, createdAt: serverTimestamp() });
        tx.update(cRef, { likeCount: count + 1 });
      }
    });
  };

  const handleToggleReplyLike = async (commentId, reply) => {
    if (!user) return navigate('/login');
    if (isSuspended) return;

    const rRef = doc(db, parentCollection, parentId, 'comments', commentId, 'replies', reply.id);
    const lRef = doc(db, parentCollection, parentId, 'comments', commentId, 'replies', reply.id, 'likes', user.uid);
    await runTransaction(db, async (tx) => {
      const rSnap = await tx.get(rRef);
      if (!rSnap.exists()) return;
      const lSnap = await tx.get(lRef);
      const count = Number(rSnap.data().likeCount || 0);
      if (lSnap.exists()) {
        tx.delete(lRef);
        tx.update(rRef, { likeCount: Math.max(0, count - 1) });
      } else {
        tx.set(lRef, { userId: user.uid, createdAt: serverTimestamp() });
        tx.update(rRef, { likeCount: count + 1 });
      }
    });
  };

  const saveEditComment = async (commentId) => {
    if (!editingText.trim()) return;
    await updateDoc(doc(db, parentCollection, parentId, 'comments', commentId), {
      text: editingText.trim(),
      editedAt: serverTimestamp(),
    });
    setEditingId(null);
    setEditingText('');
  };

  const deleteComment = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    await deleteDoc(doc(db, parentCollection, parentId, 'comments', commentId));
    await updateDoc(doc(db, parentCollection, parentId), { commentCount: increment(-1) }).catch(() => {});
  };

  const saveEditReply = async (commentId, replyId) => {
    if (!editingText.trim()) return;
    await updateDoc(doc(db, parentCollection, parentId, 'comments', commentId, 'replies', replyId), {
      text: editingText.trim(),
      editedAt: serverTimestamp(),
    });
    setEditingId(null);
    setEditingText('');
  };

  const deleteReply = async (commentId, replyId) => {
    if (!window.confirm('Delete this reply?')) return;
    await deleteDoc(doc(db, parentCollection, parentId, 'comments', commentId, 'replies', replyId));
    await updateDoc(doc(db, parentCollection, parentId, 'comments', commentId), {
      replyCount: increment(-1),
    }).catch(() => {});
  };

  return (
    <div className="details-section-card">
      <h2><IconMessage size={19} /> Comments &amp; Threaded Replies ({comments.length})</h2>

      {user ? (
        <form onSubmit={handlePostComment} className="comment-form">
          <textarea
            rows={3}
            placeholder="Share a helpful insight, question, or feedback..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            required
            disabled={isSuspended}
          />
          <div>
            <button type="submit" className="btn-primary" disabled={posting || isSuspended}>
              {posting ? 'Posting...' : 'Post Comment'}
            </button>
          </div>
        </form>
      ) : (
        <div className="alert-inline alert-info" style={{ marginBottom: '18px' }}>
          <span>Sign in to comment, reply, or like.</span>
          <button type="button" className="btn-primary btn-sm" onClick={() => navigate('/login')}>Sign In</button>
        </div>
      )}

      {comments.length === 0 ? (
        <p className="muted-text">No comments yet. Start the discussion!</p>
      ) : (
        <div className="comments-list">
          {comments.map((c) => {
            const replies = repliesByComment[c.id] || [];
            const isExpanded = expandedReplies[c.id] ?? true;
            const canEdit = user && c.userId === user.uid && !isSuspended;
            const canDel = canManageContent(userProfile, user?.uid, c) || isAdmin;
            const isLiked = Boolean(likedComments[c.id]);

            return (
              <div key={c.id} className="comment-item">
                <div className="comment-head">
                  <div>
                    {c.userId ? (
                      <Link to={`/profile/${c.userId}`}><strong>{c.user || 'Student'}</strong></Link>
                    ) : (
                      <strong>{c.user || 'Student'}</strong>
                    )}
                    <span className="muted-text"> · {formatRelativeTime(c.createdAt)}</span>
                    {c.editedAt && <span className="muted-text"> (edited)</span>}
                  </div>
                </div>

                {editingId === `c_${c.id}` ? (
                  <div className="comment-edit-box">
                    <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={2} />
                    <div className="modal-actions">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                      <button type="button" className="btn-primary btn-sm" onClick={() => saveEditComment(c.id)}>Save</button>
                    </div>
                  </div>
                ) : (
                  <p className="comment-body-text">{c.text}</p>
                )}

                <div className="comment-actions">
                  <button
                    type="button"
                    className={`like-pill-btn ${isLiked ? 'liked' : ''}`}
                    onClick={() => handleToggleCommentLike(c)}
                  >
                    <IconHeart size={13} filled={isLiked} /> {Number(c.likeCount || 0)}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => (user ? setReplyTargetId(replyTargetId === c.id ? null : c.id) : navigate('/login'))}
                  >
                    Reply ({replies.length})
                  </button>
                  {replies.length > 0 && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => setExpandedReplies((prev) => ({ ...prev, [c.id]: !isExpanded }))}
                    >
                      {isExpanded ? 'Hide replies' : `Show ${replies.length} replies`}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() =>
                      user
                        ? setReportTarget({ type: 'comment', id: c.id, title: c.text.slice(0, 60) })
                        : navigate('/login')
                    }
                  >
                    <IconFlag size={12} /> Report
                  </button>
                  {canEdit && (
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setEditingId(`c_${c.id}`);
                        setEditingText(c.text);
                      }}
                    >
                      Edit
                    </button>
                  )}
                  {canDel && (
                    <button type="button" className="btn-danger-outline btn-sm" onClick={() => deleteComment(c.id)}>
                      Delete
                    </button>
                  )}
                </div>

                {/* 1-Level Reply Composer */}
                {replyTargetId === c.id && (
                  <form onSubmit={(e) => handlePostReply(e, c)} className="reply-composer">
                    <input
                      type="text"
                      placeholder={`Reply to ${c.user}...`}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      required
                    />
                    <button type="submit" className="btn-primary btn-sm">Reply</button>
                  </form>
                )}

                {/* 1-Level Replies Thread */}
                {isExpanded && replies.length > 0 && (
                  <div className="replies-thread">
                    {replies.map((rep) => {
                      const canEditRep = user && rep.userId === user.uid && !isSuspended;
                      const canDelRep = canManageContent(userProfile, user?.uid, rep) || isAdmin;
                      return (
                        <div key={rep.id} className="reply-item">
                          <div className="comment-head">
                            {rep.userId ? (
                              <Link to={`/profile/${rep.userId}`}><strong>{rep.user || 'Student'}</strong></Link>
                            ) : (
                              <strong>{rep.user || 'Student'}</strong>
                            )}
                            <span className="muted-text"> · {formatRelativeTime(rep.createdAt)}</span>
                            {rep.editedAt && <span className="muted-text"> (edited)</span>}
                          </div>

                          {editingId === `r_${rep.id}` ? (
                            <div className="comment-edit-box">
                              <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={2} />
                              <div className="modal-actions">
                                <button type="button" className="btn-ghost btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                                <button type="button" className="btn-primary btn-sm" onClick={() => saveEditReply(c.id, rep.id)}>Save</button>
                              </div>
                            </div>
                          ) : (
                            <p className="comment-body-text">{rep.text}</p>
                          )}

                          <div className="comment-actions">
                            <button type="button" className="like-pill-btn" onClick={() => handleToggleReplyLike(c.id, rep)}>
                              <IconHeart size={12} /> {Number(rep.likeCount || 0)}
                            </button>
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() =>
                                user
                                  ? setReportTarget({ type: 'reply', id: rep.id, title: rep.text.slice(0, 60) })
                                  : navigate('/login')
                              }
                            >
                              Report
                            </button>
                            {canEditRep && (
                              <button
                                type="button"
                                className="btn-ghost btn-sm"
                                onClick={() => {
                                  setEditingId(`r_${rep.id}`);
                                  setEditingText(rep.text);
                                }}
                              >
                                Edit
                              </button>
                            )}
                            {canDelRep && (
                              <button type="button" className="btn-danger-outline btn-sm" onClick={() => deleteReply(c.id, rep.id)}>
                                Delete
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType={reportTarget?.type || 'comment'}
        targetId={reportTarget?.id || ''}
        targetTitle={reportTarget?.title || ''}
        parentPath={`${parentCollection}/${parentId}`}
      />
    </div>
  );
}

export default CommentSection;
