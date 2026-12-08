import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
import { createNotification } from '../utils/notifications';
import { formatRelativeTime } from '../utils/interactions';
import ReportModal from '../components/ReportModal';
import { IconCheck, IconFlag, IconShieldCheck } from '../components/Icons';

function QuestionDetails() {
  const { questionId } = useParams();
  const navigate = useNavigate();
  const { user, userProfile, role, isAdmin, isSuspended } = useAuth();

  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [userVotes, setUserVotes] = useState({});
  const [sortBy, setSortBy] = useState('votes');
  const [loading, setLoading] = useState(true);

  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingAnswerId, setEditingAnswerId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [reportTarget, setReportTarget] = useState(null);

  useEffect(() => {
    const unsubQ = onSnapshot(doc(db, 'queries', questionId), (snap) => {
      setQuestion(snap.exists() ? { id: snap.id, ...snap.data() } : null);
      setLoading(false);
    });
    const unsubA = onSnapshot(
      query(collection(db, 'queries', questionId, 'answers'), orderBy('createdAt', 'desc')),
      (snap) => setAnswers(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    return () => {
      unsubQ();
      unsubA();
    };
  }, [questionId]);

  useEffect(() => {
    if (!user || answers.length === 0) return;
    const unsubs = answers.map((ans) =>
      onSnapshot(doc(db, 'queries', questionId, 'answers', ans.id, 'votes', user.uid), (snap) => {
        setUserVotes((prev) => ({ ...prev, [ans.id]: snap.exists() ? snap.data().value : 0 }));
      }, () => {})
    );
    return () => unsubs.forEach((u) => u());
  }, [user, questionId, answers]);

  const sortedAnswers = useMemo(() => {
    const list = [...answers];
    if (sortBy === 'votes') {
      list.sort((a, b) => {
        if (a.isAccepted && !b.isAccepted) return -1;
        if (!a.isAccepted && b.isAccepted) return 1;
        return Number(b.upvotes || 0) - Number(a.upvotes || 0);
      });
    }
    return list;
  }, [answers, sortBy]);

  const handlePostAnswer = async (e) => {
    e.preventDefault();
    if (!user || isSuspended || !answerText.trim()) return;
    setSubmitting(true);
    try {
      const actorName = userProfile?.username || user.displayName || user.email;
      await addDoc(collection(db, 'queries', questionId, 'answers'), {
        answerText: answerText.trim(),
        answeredBy: actorName,
        answeredById: user.uid,
        answeredByRole: role,
        upvotes: 0,
        isAccepted: false,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'queries', questionId), { answerCount: increment(1) });
      if (question?.askedById && question.askedById !== user.uid) {
        await createNotification({
          recipientId: question.askedById,
          type: 'answer',
          title: 'New answer to your question',
          message: `${actorName} answered "${question.title}".`,
          link: `/queries/${questionId}`,
          actorName,
        });
      }
      setAnswerText('');
    } catch (err) {
      alert('Could not post answer: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Dedicated Upvote / Downvote transaction (1 vote per user per answer, separate from resource likes)
  const handleVote = async (answer, delta) => {
    if (!user) return navigate('/login');
    if (isSuspended) return;
    const ansRef = doc(db, 'queries', questionId, 'answers', answer.id);
    const voteRef = doc(db, 'queries', questionId, 'answers', answer.id, 'votes', user.uid);
    await runTransaction(db, async (tx) => {
      const ansSnap = await tx.get(ansRef);
      if (!ansSnap.exists()) return;
      const voteSnap = await tx.get(voteRef);
      const currentVote = voteSnap.exists() ? Number(voteSnap.data().value || 0) : 0;
      const nextVote = currentVote === delta ? 0 : delta;
      const diff = nextVote - currentVote;
      tx.update(ansRef, { upvotes: increment(diff) });
      if (nextVote === 0) tx.delete(voteRef);
      else tx.set(voteRef, { value: nextVote, updatedAt: serverTimestamp() });
    });
  };

  const handleAcceptAnswer = async (answer) => {
    if (!user || question?.askedById !== user.uid) return;
    const prevAccepted = question.acceptedAnswerId;
    if (prevAccepted && prevAccepted !== answer.id) {
      await updateDoc(doc(db, 'queries', questionId, 'answers', prevAccepted), { isAccepted: false });
    }
    const nextState = !answer.isAccepted;
    await updateDoc(doc(db, 'queries', questionId, 'answers', answer.id), { isAccepted: nextState });
    await updateDoc(doc(db, 'queries', questionId), {
      isResolved: nextState,
      acceptedAnswerId: nextState ? answer.id : '',
    });
    if (nextState && answer.answeredById && answer.answeredById !== user.uid) {
      await createNotification({
        recipientId: answer.answeredById,
        type: 'accepted_answer',
        title: 'Answer Marked Accepted',
        message: `Your answer on "${question.title}" was marked as Accepted!`,
        link: `/queries/${questionId}`,
      });
    }
  };

  if (loading) {
    return (
      <div className="page-shell"><div className="modern-loading"><div className="loading-spinner"></div><p>Loading question...</p></div></div>
    );
  }
  if (!question) {
    return (
      <div className="page-shell"><div className="modern-empty"><h2>Question not found</h2><Link to="/queries" className="btn-primary">Back to Q&amp;A</Link></div></div>
    );
  }

  const isQuestionOwner = user && question.askedById === user.uid;

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span> <Link to="/queries">Q&amp;A</Link> <span>/</span> <span>Question</span>
      </div>

      <div className="details-main-card">
        <div className="details-top-badges">
          {question.faculty && <span className="meta-chip">{question.faculty}</span>}
          {question.department && <span className="meta-chip">{question.department}</span>}
          {question.isResolved && <span className="verified-badge"><IconCheck size={13} /> Accepted Answer</span>}
        </div>
        <h1>{question.title}</h1>
        {question.description && <p className="details-description">{question.description}</p>}
        {question.attachmentUrl && (
          <a href={question.attachmentUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm" style={{ marginBottom: '12px' }}>
            📎 Supporting Attachment ↗
          </a>
        )}
        <div className="qa-footer-row" style={{ marginTop: '10px' }}>
          <span className="muted-text">
            Asked by <Link to={`/profile/${question.askedById}`}><strong>{question.askedBy}</strong></Link> · {formatRelativeTime(question.createdAt)}
          </span>
          <div className="modern-card-actions">
            <button type="button" className="btn-ghost btn-sm" onClick={() => (user ? setReportTarget({ type: 'question', id: question.id, title: question.title }) : navigate('/login'))}>
              <IconFlag size={13} /> Report
            </button>
            {(isQuestionOwner || isAdmin) && (
              <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                if (!window.confirm('Delete this question?')) return;
                await deleteDoc(doc(db, 'queries', questionId));
                navigate('/queries');
              }}>
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="details-section-card">
        <div className="split-card-head">
          <h2>Answers ({answers.length})</h2>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="compact-select">
            <option value="votes">Sort: Most Votes</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>

        <div className="answers-list">
          {sortedAnswers.length === 0 ? <p className="muted-text">No answers yet. Share the first answer below!</p> : sortedAnswers.map((ans) => {
            const myVote = userVotes[ans.id] || 0;
            const isAnsOwner = user && ans.answeredById === user.uid;
            return (
              <div key={ans.id} className={`answer-card ${ans.isAccepted ? 'accepted' : ''}`}>
                <div className="vote-column">
                  <button type="button" className={`vote-btn ${myVote === 1 ? 'active-up' : ''}`} onClick={() => handleVote(ans, 1)}>▲</button>
                  <strong className="vote-score">{Number(ans.upvotes || 0)}</strong>
                  <button type="button" className={`vote-btn ${myVote === -1 ? 'active-down' : ''}`} onClick={() => handleVote(ans, -1)}>▼</button>
                </div>

                <div className="answer-content">
                  <div className="answer-meta-row">
                    <Link to={`/profile/${ans.answeredById}`}><strong>{ans.answeredBy}</strong></Link>
                    {ans.answeredByRole === 'admin' && <span className="verified-badge"><IconShieldCheck size={12} /> Admin</span>}
                    {ans.isAccepted && <span className="accepted-pill"><IconCheck size={12} /> Accepted</span>}
                    <span className="muted-text">· {formatRelativeTime(ans.createdAt)}</span>
                  </div>

                  {editingAnswerId === ans.id ? (
                    <div className="comment-edit-box">
                      <textarea value={editingText} onChange={(e) => setEditingText(e.target.value)} rows={3} />
                      <div className="modal-actions">
                        <button type="button" className="btn-ghost btn-sm" onClick={() => setEditingAnswerId(null)}>Cancel</button>
                        <button type="button" className="btn-primary btn-sm" onClick={async () => {
                          if (!editingText.trim()) return;
                          await updateDoc(doc(db, 'queries', questionId, 'answers', ans.id), { answerText: editingText.trim(), editedAt: serverTimestamp() });
                          setEditingAnswerId(null);
                        }}>Save</button>
                      </div>
                    </div>
                  ) : (
                    <p className="answer-text">{ans.answerText}</p>
                  )}

                  <div className="comment-actions">
                    {isQuestionOwner && (
                      <button type="button" className="btn-ghost btn-sm" onClick={() => handleAcceptAnswer(ans)}>
                        {ans.isAccepted ? 'Unmark Accepted' : '✓ Mark Accepted'}
                      </button>
                    )}
                    <button type="button" className="btn-ghost btn-sm" onClick={() => (user ? setReportTarget({ type: 'answer', id: ans.id, title: ans.answerText.slice(0, 50) }) : navigate('/login'))}>
                      Report
                    </button>
                    {isAnsOwner && (
                      <button type="button" className="btn-ghost btn-sm" onClick={() => { setEditingAnswerId(ans.id); setEditingText(ans.answerText); }}>
                        Edit
                      </button>
                    )}
                    {(isAnsOwner || isAdmin) && (
                      <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                        if (!window.confirm('Delete this answer?')) return;
                        await deleteDoc(doc(db, 'queries', questionId, 'answers', ans.id));
                        await updateDoc(doc(db, 'queries', questionId), { answerCount: increment(-1) });
                      }}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="answer-composer">
          <h3>Your Answer</h3>
          {user ? (
            <form onSubmit={handlePostAnswer} className="comment-form">
              <textarea rows={4} placeholder="Write a helpful answer..." value={answerText} onChange={(e) => setAnswerText(e.target.value)} required disabled={isSuspended} />
              <button type="submit" className="btn-primary" disabled={submitting || isSuspended}>
                {submitting ? 'Posting...' : 'Post Answer'}
              </button>
            </form>
          ) : (
            <button type="button" className="btn-primary" onClick={() => navigate('/login')}>Sign in to Answer</button>
          )}
        </div>
      </div>

      <ReportModal
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        targetType={reportTarget?.type || 'question'}
        targetId={reportTarget?.id || ''}
        targetTitle={reportTarget?.title || ''}
      />
    </div>
  );
}

export default QuestionDetails;
