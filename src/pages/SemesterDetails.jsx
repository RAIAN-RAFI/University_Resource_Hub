import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  ACADEMIC_RESOURCE_TYPES,
  ALL_SEMESTERS,
  STUDY_YEARS,
  findDepartment,
  getSemestersForYear,
} from '../data/academics';
import { calculatePopularityScore } from '../utils/interactions';
import ResourceCard from '../components/ResourceCard';
import BookmarkModal from '../components/BookmarkModal';
import { IconSearch } from '../components/Icons';

function SemesterDetails() {
  const { facultyId, departmentId, yearId, semesterId } = useParams();
  const { facultiesList } = useAuth();
  const resolved = findDepartment(departmentId, facultyId, facultiesList);
  const yearObj = STUDY_YEARS.find((y) => y.id === yearId) || STUDY_YEARS[0];
  const semObj = semesterId ? ALL_SEMESTERS.find((s) => s.id === semesterId) : null;

  const [resources, setResources] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('latest');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [bookmarkTarget, setBookmarkTarget] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'resources'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setResources(snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed' && r.type !== 'Request / Query'));
    }, () => {});
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    if (!resolved) return [];
    const { department } = resolved;
    const s = search.toLowerCase().trim();
    const list = resources.filter((r) => {
      const depMatch = r.department === department.name || r.departmentId === department.id;
      const yrMatch = r.studyYear === yearObj.id;
      const semMatch = !semObj || r.semesterId === semObj.id;
      const typeMatch = typeFilter === 'All' || r.type === typeFilter || r.resourceType === typeFilter;
      const verMatch = !verifiedOnly || Boolean(r.isVerified);
      const searchMatch =
        !s ||
        r.title?.toLowerCase().includes(s) ||
        r.description?.toLowerCase().includes(s) ||
        (Array.isArray(r.tags) && r.tags.some((t) => t.toLowerCase().includes(s)));
      return depMatch && yrMatch && semMatch && typeMatch && verMatch && searchMatch;
    });

    const sorted = [...list];
    if (sortBy === 'downloaded') sorted.sort((a, b) => Number(b.downloadCount || 0) - Number(a.downloadCount || 0));
    else if (sortBy === 'viewed') sorted.sort((a, b) => Number(b.viewCount || 0) - Number(a.viewCount || 0));
    else if (sortBy === 'liked') sorted.sort((a, b) => Number(b.likeCount || 0) - Number(a.likeCount || 0));
    else if (sortBy === 'bookmarked') sorted.sort((a, b) => Number(b.bookmarkCount || 0) - Number(a.bookmarkCount || 0));
    else if (sortBy === 'popular') sorted.sort((a, b) => calculatePopularityScore(b) - calculatePopularityScore(a));
    return sorted;
  }, [resources, resolved, yearObj.id, semObj, typeFilter, verifiedOnly, search, sortBy]);

  if (!resolved) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>Semester page not found</h2>
          <Link to="/faculties" className="btn-primary">Back to Faculties</Link>
        </div>
      </div>
    );
  }

  const { faculty, department } = resolved;
  const yearSemesters = getSemestersForYear(yearObj.id);

  return (
    <div className="page-shell">
      <div className="breadcrumb-row">
        <Link to="/">Home</Link> <span>/</span>
        <Link to="/faculties">Faculties</Link> <span>/</span>
        <Link to={`/faculties/${faculty.slug || faculty.id}`}>{faculty.shortName || faculty.name}</Link> <span>/</span>
        <Link to={`/faculties/${faculty.slug || faculty.id}/${department.slug || department.id}`}>{department.name}</Link> <span>/</span>
        <span>{yearObj.name}</span>
        {semObj && <><span>/</span><span>{semObj.name}</span></>}
      </div>

      <div className="page-hero-card">
        <span className="section-eyebrow">{department.name.toUpperCase()}</span>
        <h1>{yearObj.name} {semObj ? `· ${semObj.name}` : `(${yearObj.label})`}</h1>
        <p>Resources strictly scoped to {faculty.name} → {department.name} → {yearObj.name}{semObj ? ` → ${semObj.name}` : ''}.</p>

        <div className="pills" style={{ marginTop: '14px' }}>
          {yearSemesters.map((s) => (
            <Link
              key={s.id}
              to={`/faculties/${faculty.slug || faculty.id}/${department.slug || department.id}/${yearObj.id}/${s.id}`}
              className={`pill modern-pill ${semObj?.id === s.id ? 'active' : ''}`}
            >
              {s.name}
            </Link>
          ))}
        </div>
      </div>

      <div className="filter-panel">
        <div className="qa-toolbar">
          <div className="modern-search-wrap" style={{ flex: 1 }}>
            <IconSearch size={18} />
            <input
              type="text"
              placeholder="Search inside this semester..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="compact-select">
            <option value="latest">Latest Uploads</option>
            <option value="downloaded">Most Downloaded</option>
            <option value="viewed">Most Viewed</option>
            <option value="liked">Most Liked</option>
            <option value="bookmarked">Most Bookmarked</option>
            <option value="popular">Most Popular</option>
          </select>

          <label className="pref-toggle" style={{ whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
            <span>Verified Only</span>
          </label>
        </div>

        <div className="pills">
          {['All', ...ACADEMIC_RESOURCE_TYPES].map((t) => (
            <button
              key={t}
              type="button"
              className={`pill modern-pill ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="modern-empty">
          <h3>No resources in this semester yet</h3>
          <Link to="/upload" className="btn-primary">Upload Material</Link>
        </div>
      ) : (
        <div className="modern-resource-grid">
          {filtered.map((r) => (
            <ResourceCard key={r.id} resource={r} onBookmarkClick={setBookmarkTarget} />
          ))}
        </div>
      )}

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

export default SemesterDetails;
