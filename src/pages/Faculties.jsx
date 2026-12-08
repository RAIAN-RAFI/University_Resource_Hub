import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';

function Faculties() {
  const { facultiesList } = useAuth();
  const [resources, setResources] = useState([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'resources'), (snap) => {
      setResources(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed' && r.type !== 'Request / Query'));
    }, () => {});
    return () => unsub();
  }, []);

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span> <span>Academic Faculties</span>
      </div>

      <div className="page-hero-card">
        <span className="section-eyebrow">FACULTY → DEPARTMENT → YEAR → SEMESTER</span>
        <h1>University Faculties</h1>
        <p>
          Select your faculty to browse departments, academic years (Year 1–4), and semesters (Semester 1–8).
        </p>
      </div>

      <div className="faculties-grid">
        {facultiesList.map((fac) => {
          const deptCount = (fac.departments || []).length;
          const resCount = resources.filter((r) => r.faculty === fac.name || r.facultyId === fac.id).length;

          return (
            <article key={fac.id} className="faculty-card">
              <div className="faculty-card-top">
                <span className="faculty-card-icon">{fac.icon || '🏛️'}</span>
                <span className="faculty-dept-count">{deptCount} Department{deptCount !== 1 ? 's' : ''}</span>
              </div>
              <h2>{fac.name}</h2>
              <p className="faculty-card-desc">{fac.description}</p>

              <div className="faculty-metrics">
                <div><strong>{deptCount}</strong><span>Departments</span></div>
                <div><strong>4</strong><span>Years</span></div>
                <div><strong>{resCount}</strong><span>Resources</span></div>
              </div>

              <div className="faculty-dept-pills">
                {(fac.departments || []).slice(0, 4).map((d) => (
                  <Link key={d.id} to={`/faculties/${fac.slug || fac.id}/${d.slug || d.id}`} className="dept-mini-pill">
                    {d.shortName || d.name}
                  </Link>
                ))}
              </div>

              <Link to={`/faculties/${fac.slug || fac.id}`} className="btn-primary faculty-cta">
                View Departments →
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default Faculties;
