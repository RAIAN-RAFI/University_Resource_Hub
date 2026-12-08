import { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { REPORT_REASONS } from '../utils/roles';
import { IconFlag } from './Icons';

function ReportModal({ isOpen, onClose, targetType = 'academic', targetId, targetTitle, parentPath = '' }) {
  const { user, userProfile, isSuspended } = useAuth();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setFeedback('Please sign in to submit a report.');
      return;
    }
    if (isSuspended) {
      setFeedback('Suspended accounts cannot submit reports.');
      return;
    }

    setSubmitting(true);
    setFeedback('');
    try {
      await addDoc(collection(db, 'reports'), {
        targetType,
        targetId,
        targetTitle: targetTitle || 'Untitled',
        parentPath,
        reportedBy: user.uid,
        reporterName: userProfile?.username || user.displayName || user.email,
        reason,
        description: description.trim(),
        status: 'Pending',
        reviewedBy: '',
        resolutionNote: '',
        createdAt: serverTimestamp(),
      });

      setFeedback('Report submitted. Platform Admin will review it shortly.');
      setDescription('');
      window.setTimeout(() => {
        setFeedback('');
        onClose();
      }, 1100);
    } catch (err) {
      setFeedback('Could not submit report: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="report-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-row">
            <span className="modal-icon-danger"><IconFlag size={18} /></span>
            <div>
              <h3 id="report-modal-title">Report {targetType}</h3>
              <p className="modal-subtitle">{targetTitle}</p>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            Reason
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>

          <label>
            Details (optional)
            <textarea
              rows={3}
              placeholder="Explain why this item should be reviewed by Admin..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <p className="modal-note">
            Reports never auto-delete content. Every report is reviewed by the Admin.
          </p>

          {feedback && (
            <div className={`alert-inline ${feedback.startsWith('Report submitted') ? 'alert-success' : 'alert-error'}`}>
              {feedback}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-danger-solid" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ReportModal;
