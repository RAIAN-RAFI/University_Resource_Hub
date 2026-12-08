import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ALL_SEMESTERS, ROUTINE_TYPES, STUDY_YEARS } from '../data/academics';
import { formatRelativeTime } from '../utils/interactions';
import PdfPreviewModal from '../components/PdfPreviewModal';
import { IconCalendar, IconDownload, IconEye } from '../components/Icons';

function Routines() {
  const { facultiesList, isAdmin } = useAuth();
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedType, setSelectedType] = useState('');
  const [previewRoutine, setPreviewRoutine] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'routines'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setRoutines(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => (r.status || 'Published') === 'Published')
      );
      setLoading(false);
    }, () => setLoading(false));
    return () => unsub();
  }, []);

  const facObj = facultiesList.find((f) => f.name === selectedFaculty);
  const deptList = facObj ? facObj.departments : [];
  const semList = selectedYear ? ALL_SEMESTERS.filter((s) => s.yearId === selectedYear) : ALL_SEMESTERS;

  const filtered = useMemo(() => {
    return routines.filter((r) => {
      const mF = !selectedFaculty || r.faculty === selectedFaculty;
      const mD = !selectedDepartment || r.department === selectedDepartment;
      const mY = !selectedYear || r.studyYear === selectedYear;
      const mS = !selectedSemester || r.semesterId === selectedSemester;
      const mT = !selectedType || r.routineType === selectedType;
      return mF && mD && mY && mS && mT;
    });
  }, [routines, selectedFaculty, selectedDepartment, selectedYear, selectedSemester, selectedType]);

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span> <span>Academic Routines</span>
      </div>

      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">ACADEMIC SCHEDULES</span>
            <h1><IconCalendar size={24} /> University Routines</h1>
            <p>Class routines, Midterm schedules, Final exam routines, Lab exam schedules, and Class test dates.</p>
          </div>
          {isAdmin && (
            <Link to="/admin/routines" className="btn-primary">Manage &amp; Publish Routines</Link>
          )}
        </div>
      </div>

      <div className="filter-panel">
        <div className="modern-filters-4">
          <label className="filter-field">
            <span>FACULTY</span>
            <select value={selectedFaculty} onChange={(e) => { setSelectedFaculty(e.target.value); setSelectedDepartment(''); }}>
              <option value="">All Faculties</option>
              {facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>DEPARTMENT</span>
            <select value={selectedDepartment} onChange={(e) => setSelectedDepartment(e.target.value)} disabled={!selectedFaculty}>
              <option value="">{selectedFaculty ? 'All Departments' : 'Select Faculty First'}</option>
              {deptList.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>YEAR</span>
            <select value={selectedYear} onChange={(e) => { setSelectedYear(e.target.value); setSelectedSemester(''); }}>
              <option value="">All Years</option>
              {STUDY_YEARS.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>SEMESTER</span>
            <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)}>
              <option value="">All Semesters</option>
              {semList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>

        <div className="type-filter-area">
          <div className="pills">
            <button type="button" className={`pill modern-pill ${!selectedType ? 'active' : ''}`} onClick={() => setSelectedType('')}>
              All Categories
            </button>
            {ROUTINE_TYPES.map((rt) => (
              <button key={rt} type="button" className={`pill modern-pill ${selectedType === rt ? 'active' : ''}`} onClick={() => setSelectedType(rt)}>
                {rt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="modern-loading"><div className="loading-spinner"></div><p>Loading routines...</p></div>
      ) : filtered.length === 0 ? (
        <div className="modern-empty">
          <h3>No published routines match your filter</h3>
          <p>Published class and exam routines from the Admin will appear here.</p>
        </div>
      ) : (
        <div className="qa-list">
          {filtered.map((r) => (
            <article key={r.id} className="library-item-card">
              <div className="library-item-main">
                <div className="resource-badge-group">
                  <span className="resource-type-badge">{r.routineType}</span>
                  {r.faculty && <span className="meta-chip">{r.faculty}</span>}
                  {r.department && <span className="meta-chip">{r.department}</span>}
                  {r.studyYear && <span className="meta-chip">{r.studyYear}</span>}
                  {r.semesterId && <span className="meta-chip">{r.semesterId}</span>}
                </div>
                <h3>{r.title}</h3>
                {r.description && <p className="muted-text">{r.description}</p>}
                <span className="muted-text">
                  {r.dateRange ? `Schedule: ${r.dateRange} · ` : ''}Published {formatRelativeTime(r.publishedAt || r.createdAt)}
                </span>
              </div>
              <div className="library-item-actions">
                {r.fileUrl && (
                  <>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setPreviewRoutine(r)}>
                      <IconEye size={14} /> Preview
                    </button>
                    <a href={r.fileUrl} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
                      <IconDownload size={14} /> Download
                    </a>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <PdfPreviewModal
        isOpen={Boolean(previewRoutine)}
        onClose={() => setPreviewRoutine(null)}
        fileUrl={previewRoutine?.fileUrl}
        title={previewRoutine?.title || 'Routine'}
      />
    </div>
  );
}

export default Routines;
