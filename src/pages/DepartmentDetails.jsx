import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { STUDY_YEARS, findDepartment, getSemestersForYear } from '../data/academics';
import ResourceCard from '../components/ResourceCard';
import BookmarkModal from '../components/BookmarkModal';

function DepartmentDetails() {
  const { facultyId, departmentId } = useParams();
  const { facultiesList } = useAuth();
  const resolved = findDepartment(departmentId, facultyId, facultiesList);

  const [resources, setResources] = useState([]);
  const [customSemesters, setCustomSemesters] = useState([]);
  const [bookmarkTarget, setBookmarkTarget] = useState(null);

  useEffect(() => {
    const unsubR = onSnapshot(collection(db, 'resources'), (snap) => {
      setResources(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed' && r.type !== 'Request / Query'));
    }, () => {});
    const unsubS = onSnapshot(collection(db, 'semesters'), (snap) => {
      setCustomSemesters(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    return () => {
      unsubR();
      unsubS();
    };
  }, []);

  const deptResources = useMemo(() => {
    if (!resolved) return [];
    return resources.filter(
      (r) => r.department === resolved.department.name || r.departmentId === resolved.department.id
    );
  }, [resources, resolved]);

  if (!resolved) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>Department not found</h2>
          <Link to="/faculties" className="btn-primary">Browse Faculties</Link>
        </div>
      </div>
    );
  }

  const { faculty, department } = resolved;

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/faculties">Faculties</Link> <span>/</span>
        <Link to={`/faculties/${faculty.slug || faculty.id}`}>{faculty.shortName || faculty.name}</Link> <span>/</span>
        <span>{department.name}</span>
      </div>

      <div className="page-hero-card">
        <span className="section-eyebrow">{faculty.name.toUpperCase()}</span>
        <h1>{department.name}</h1>
        <p>{department.description}</p>
        <div className="hero-quick-links">
          <span className="quick-chip">📚 {deptResources.length} Academic Resources</span>
          <Link to="/routines" className="quick-chip">📅 Department Routines</Link>
          <Link to="/upload" className="quick-chip quick-chip-primary">+ Upload for {department.shortName || department.name}</Link>
        </div>
      </div>

      <section className="hierarchy-section">
        <h2>Academic Years &amp; Semesters</h2>
        <div className="years-grid">
          {STUDY_YEARS.map((year) => {
            const sems = getSemestersForYear(year.id, customSemesters);
            const yearResCount = deptResources.filter((r) => r.studyYear === year.id).length;

            return (
              <div key={year.id} className="year-card">
                <div className="year-card-head">
                  <div>
                    <span className="section-eyebrow">{year.label.toUpperCase()}</span>
                    <h3>{year.name}</h3>
                  </div>
                  <span className="results-count">{yearResCount} files</span>
                </div>

                <div className="semester-links-list">
                  {sems.map((sem) => {
                    const semCount = deptResources.filter(
                      (r) => r.studyYear === year.id && r.semesterId === sem.id
                    ).length;
                    return (
                      <Link
                        key={sem.id}
                        to={`/faculties/${faculty.slug || faculty.id}/${department.slug || department.id}/${year.id}/${sem.id}`}
                        className="semester-link-tile"
                      >
                        <div>
                          <strong>{sem.name}</strong>
                          <span>{semCount} resource{semCount !== 1 ? 's' : ''}</span>
                        </div>
                        <span>→</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="hierarchy-section">
        <h2>Latest Uploads in {department.name} ({deptResources.length})</h2>
        {deptResources.length === 0 ? (
          <div className="modern-empty">
            <p>No resources uploaded for this department yet.</p>
            <Link to="/upload" className="btn-primary">Upload First Resource</Link>
          </div>
        ) : (
          <div className="modern-resource-grid">
            {deptResources.slice(0, 9).map((r) => (
              <ResourceCard key={r.id} resource={r} onBookmarkClick={setBookmarkTarget} />
            ))}
          </div>
        )}
      </section>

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

export default DepartmentDetails;
