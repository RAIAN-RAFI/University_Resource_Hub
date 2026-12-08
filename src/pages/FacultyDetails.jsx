import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { findFaculty } from '../data/academics';

function FacultyDetails() {
  const { facultyId } = useParams();
  const { facultiesList } = useAuth();
  const faculty = findFaculty(facultyId, facultiesList);

  const [resources, setResources] = useState([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'resources'), (snap) => {
      setResources(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed' && r.type !== 'Request / Query'));
    }, () => {});
    return () => unsub();
  }, []);

  if (!faculty) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>Faculty not found</h2>
          <Link to="/faculties" className="btn-primary">Back to Faculties</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/faculties">Faculties</Link> <span>/</span>
        <span>{faculty.name}</span>
      </div>

      <div className="page-hero-card">
        <span className="section-eyebrow">FACULTY OVERVIEW</span>
        <h1>{faculty.icon || '🏛️'} {faculty.name}</h1>
        <p>{faculty.description}</p>
      </div>

      <div className="departments-grid">
        {(faculty.departments || []).map((dept) => {
          const deptRes = resources.filter(
            (r) => r.department === dept.name || r.departmentId === dept.id
          );

          return (
            <article key={dept.id} className="department-card">
              <div className="dept-card-header">
                <span className="course-code-pill">{dept.shortName || 'DEPT'}</span>
                <span className="results-count">{deptRes.length} resources</span>
              </div>
              <h3>{dept.name}</h3>
              <p>{dept.description}</p>
              <div className="dept-stats-line">
                <span>Year 1 – Year 4</span>
                <span>·</span>
                <span>Semester 1 – Semester 8</span>
              </div>
              <div className="dept-card-actions">
                <Link to={`/faculties/${faculty.slug || faculty.id}/${dept.slug || dept.id}`} className="btn-primary">
                  Open Department →
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default FacultyDetails;
