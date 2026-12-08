import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { findFaculty } from '../data/academics';
import { validateResourceFile } from '../utils/fileValidation';
import { formatRelativeTime } from '../utils/interactions';
import { IconCheck, IconSearch } from '../components/Icons';

const CLOUD_NAME = 'bsgod5be';
const UPLOAD_PRESET = 'resource_hub_uploads';

function Queries() {
  const { user, userProfile, isSuspended, facultiesList } = useAuth();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [facultyName, setFacultyName] = useState('');
  const [departmentName, setDepartmentName] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [attachFile, setAttachFile] = useState(null);
  const [posting, setPosting] = useState(false);
  const [message, setMessage] = useState('');

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState('newest');
  const [showComposer, setShowComposer] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'queries'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setQuestions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const facultyObj = findFaculty(facultyName, facultiesList);
  const availableDepts = facultyObj?.departments || [];

  const handleFilePick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return setAttachFile(null);
    const isImg = f.type?.startsWith('image/');
    const res = await validateResourceFile(f, isImg ? 'Image' : 'PDF');
    if (!res.valid) {
      setMessage(res.message);
      setAttachFile(null);
      e.target.value = '';
      return;
    }
    setMessage('');
    setAttachFile(f);
  };

  const uploadAttachment = (file) =>
    new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('upload_preset', UPLOAD_PRESET);
      fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, { method: 'POST', body: fd })
        .then((r) => r.json())
        .then((d) => (d.secure_url ? resolve(d.secure_url) : reject(new Error('Attachment upload failed'))))
        .catch(reject);
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || isSuspended) {
      setMessage('You must be signed in with an active account to ask a question.');
      return;
    }
    if (!title.trim()) {
      setMessage('Please enter a question title.');
      return;
    }

    setPosting(true);
    setMessage('');
    try {
      let attachmentUrl = '';
      if (attachFile) attachmentUrl = await uploadAttachment(attachFile);

      const tags = tagsInput.split(',').map((t) => t.trim()).filter(Boolean);
      const ref = await addDoc(collection(db, 'queries'), {
        title: title.trim(),
        description: description.trim(),
        faculty: facultyName,
        department: departmentName,
        tags,
        attachmentUrl,
        askedBy: userProfile?.username || user.displayName || user.email,
        askedById: user.uid,
        answerCount: 0,
        isResolved: false,
        acceptedAnswerId: '',
        createdAt: serverTimestamp(),
      });

      setTitle('');
      setDescription('');
      setTagsInput('');
      setAttachFile(null);
      setShowComposer(false);
      navigate(`/queries/${ref.id}`);
    } catch (err) {
      setMessage('Error: ' + err.message);
    } finally {
      setPosting(false);
    }
  };

  const filteredQuestions = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    let list = questions.filter((q) => {
      const match =
        !s ||
        q.title?.toLowerCase().includes(s) ||
        q.description?.toLowerCase().includes(s) ||
        q.department?.toLowerCase().includes(s) ||
        (Array.isArray(q.tags) && q.tags.some((t) => t.toLowerCase().includes(s)));
      if (!match) return false;
      if (filterTab === 'unanswered') return Number(q.answerCount || 0) === 0;
      if (filterTab === 'resolved') return Boolean(q.isResolved);
      return true;
    });
    if (filterTab === 'popular') {
      list = [...list].sort((a, b) => Number(b.answerCount || 0) - Number(a.answerCount || 0));
    }
    return list;
  }, [questions, searchTerm, filterTab]);

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">ACADEMIC Q&amp;A COMMUNITY</span>
            <h1>Questions &amp; Answers</h1>
            <p>Ask academic or technical questions, upvote helpful answers, and mark accepted solutions.</p>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={() => (user ? setShowComposer((s) => !s) : navigate('/login'))}
          >
            {showComposer ? 'Close Question Form' : '+ Ask a Question'}
          </button>
        </div>
      </div>

      {showComposer && user && (
        <form onSubmit={handleSubmit} className="upload-form-card" style={{ marginBottom: '26px' }}>
          <h3>Ask a Question</h3>
          <label>
            Question Title *
            <input type="text" placeholder="e.g. How does Dijkstra's algorithm handle negative weights?" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            Description / Context
            <textarea rows={3} placeholder="Explain what you've tried or attach a reference..." value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>

          <div className="form-grid-2">
            <label>
              Faculty (optional)
              <select value={facultyName} onChange={(e) => { setFacultyName(e.target.value); setDepartmentName(''); }}>
                <option value="">General / Any Faculty</option>
                {facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
              </select>
            </label>
            <label>
              Department (optional)
              <select value={departmentName} onChange={(e) => setDepartmentName(e.target.value)} disabled={!facultyName}>
                <option value="">{facultyName ? 'Any Department' : 'Select Faculty First'}</option>
                {availableDepts.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </label>
          </div>

          <div className="form-grid-2">
            <label>
              Tags (comma-separated)
              <input type="text" placeholder="e.g. algorithms, physics, exam" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
            </label>
            <label>
              Supporting Image or PDF (optional)
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={handleFilePick} />
            </label>
          </div>

          {message && <p className="alert-inline alert-error">{message}</p>}
          <button type="submit" className="btn-primary" disabled={posting || isSuspended}>
            {posting ? 'Posting...' : 'Publish Question'}
          </button>
        </form>
      )}

      <div className="qa-toolbar">
        <div className="modern-search-wrap" style={{ flex: 1 }}>
          <IconSearch size={18} />
          <input type="text" placeholder="Search questions or tags..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        </div>
        <div className="discovery-tabs">
          {[
            { id: 'newest', label: 'Newest' },
            { id: 'unanswered', label: 'Unanswered' },
            { id: 'popular', label: 'Most Popular' },
            { id: 'resolved', label: 'Accepted' },
          ].map((t) => (
            <button key={t.id} type="button" className={`discovery-tab ${filterTab === t.id ? 'active' : ''}`} onClick={() => setFilterTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading questions...</p></div>
      ) : filteredQuestions.length === 0 ? (
        <div className="modern-empty">
          <h3>No questions found</h3>
          <p>Be the first to start a discussion!</p>
        </div>
      ) : (
        <div className="qa-list">
          {filteredQuestions.map((q) => (
            <Link key={q.id} to={`/queries/${q.id}`} className="qa-card">
              <div className="qa-stats-col">
                <div className={`qa-stat-box ${q.isResolved ? 'resolved' : ''}`}>
                  <strong>{q.answerCount || 0}</strong>
                  <span>{q.isResolved ? <><IconCheck size={12} /> Solved</> : 'answers'}</span>
                </div>
              </div>
              <div className="qa-body-col">
                <div className="resource-badge-group">
                  {q.faculty && <span className="meta-chip">{q.faculty}</span>}
                  {q.department && <span className="meta-chip">{q.department}</span>}
                </div>
                <h3>{q.title}</h3>
                {q.description && <p className="qa-excerpt">{q.description}</p>}
                <div className="qa-footer-row">
                  <div className="tags-row">
                    {Array.isArray(q.tags) && q.tags.map((t) => <span key={t} className="tag-chip">#{t}</span>)}
                  </div>
                  <span className="muted-text">Asked by <strong>{q.askedBy}</strong> · {formatRelativeTime(q.createdAt)}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default Queries;
