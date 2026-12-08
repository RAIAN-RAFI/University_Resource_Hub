import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { ACADEMIC_RESOURCE_TYPES, ALL_SEMESTERS, STUDY_YEARS } from '../data/academics';
import { calculatePopularityScore, formatRelativeTime } from '../utils/interactions';
import { logAdminAction } from '../utils/notifications';
import ResourceCard from '../components/ResourceCard';
import BookmarkModal from '../components/BookmarkModal';
import { IconSearch } from '../components/Icons';

function Home() {
  const { user, userProfile, isAdmin, facultiesList, generalTopicsList } = useAuth();

  const [academicResources, setAcademicResources] = useState([]);
  const [generalResources, setGeneralResources] = useState([]);
  const [researchPapers, setResearchPapers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchAreaTab, setSearchAreaTab] = useState('academic');
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [bookmarkTarget, setBookmarkTarget] = useState(null);

  const explorerRef = useRef(null);

  useEffect(() => {
    const unsubs = [
      onSnapshot(query(collection(db, 'resources'), orderBy('createdAt', 'desc')), (s) => {
        setAcademicResources(
          s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed' && r.type !== 'Request / Query')
        );
        setLoading(false);
      }, () => setLoading(false)),
      onSnapshot(query(collection(db, 'generalResources'), orderBy('createdAt', 'desc')), (s) => {
        setGeneralResources(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed'));
      }, () => {}),
      onSnapshot(query(collection(db, 'researchPapers'), orderBy('createdAt', 'desc')), (s) => {
        setResearchPapers(s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status !== 'removed'));
      }, () => {}),
      onSnapshot(query(collection(db, 'queries'), orderBy('createdAt', 'desc'), limit(20)), (s) => {
        setQuestions(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      }, () => {}),
      onSnapshot(query(collection(db, 'announcements'), orderBy('createdAt', 'desc')), (s) => {
        setAnnouncements(
          s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((a) => (a.status || 'Published') === 'Published')
        );
      }, () => {}),
      onSnapshot(query(collection(db, 'routines'), orderBy('createdAt', 'desc')), (s) => {
        setRoutines(
          s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => (r.status || 'Published') === 'Published')
        );
      }, () => {}),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const facObj = facultiesList.find((f) => f.name === selectedFaculty);
  const deptList = facObj ? facObj.departments : [];
  const availableSemesters = selectedYear
    ? ALL_SEMESTERS.filter((s) => s.yearId === selectedYear)
    : ALL_SEMESTERS;

  const filteredAcademic = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    const list = academicResources.filter((r) => {
      const mSearch =
        !q ||
        r.title?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.faculty?.toLowerCase().includes(q) ||
        r.department?.toLowerCase().includes(q) ||
        r.uploadedBy?.toLowerCase().includes(q) ||
        (Array.isArray(r.tags) && r.tags.some((t) => t.toLowerCase().includes(q)));
      const mFac = !selectedFaculty || r.faculty === selectedFaculty;
      const mDept = !selectedDepartment || r.department === selectedDepartment;
      const mYear = !selectedYear || r.studyYear === selectedYear;
      const mSem = !selectedSemester || r.semesterId === selectedSemester;
      const mType =
        selectedType === 'All' || r.type === selectedType || r.resourceType === selectedType;
      return mSearch && mFac && mDept && mYear && mSem && mType;
    });
    const sorted = [...list];
    if (sortBy === 'popular') sorted.sort((a, b) => calculatePopularityScore(b) - calculatePopularityScore(a));
    else if (sortBy === 'downloads') sorted.sort((a, b) => Number(b.downloadCount || 0) - Number(a.downloadCount || 0));
    else if (sortBy === 'likes') sorted.sort((a, b) => Number(b.likeCount || 0) - Number(a.likeCount || 0));
    else if (sortBy === 'views') sorted.sort((a, b) => Number(b.viewCount || 0) - Number(a.viewCount || 0));
    return sorted;
  }, [academicResources, searchTerm, selectedFaculty, selectedDepartment, selectedYear, selectedSemester, selectedType, sortBy]);

  const searchQ = searchTerm.toLowerCase().trim();
  const matchedGeneral = useMemo(
    () =>
      generalResources.filter(
        (g) =>
          !searchQ ||
          g.title?.toLowerCase().includes(searchQ) ||
          g.topicName?.toLowerCase().includes(searchQ) ||
          g.description?.toLowerCase().includes(searchQ) ||
          (Array.isArray(g.tags) && g.tags.some((t) => t.toLowerCase().includes(searchQ)))
      ),
    [generalResources, searchQ]
  );

  const matchedPapers = useMemo(
    () =>
      researchPapers.filter(
        (p) =>
          !searchQ ||
          p.title?.toLowerCase().includes(searchQ) ||
          p.researchField?.toLowerCase().includes(searchQ) ||
          p.researchTopic?.toLowerCase().includes(searchQ) ||
          p.authors?.toLowerCase().includes(searchQ)
      ),
    [researchPapers, searchQ]
  );

  const matchedQuestions = useMemo(
    () =>
      questions.filter(
        (q) =>
          !searchQ ||
          q.title?.toLowerCase().includes(searchQ) ||
          q.description?.toLowerCase().includes(searchQ)
      ),
    [questions, searchQ]
  );

  const handleDelete = async (resource) => {
    if (!window.confirm(`Delete "${resource.title}"?`)) return;
    await deleteDoc(doc(db, 'resources', resource.id));
    if (isAdmin && resource.ownerId !== user?.uid) {
      await logAdminAction({
        adminId: user.uid,
        adminName: userProfile?.username || user.email,
        action: 'DELETE_ACADEMIC_RESOURCE',
        targetType: 'resources',
        targetId: resource.id,
        details: `Deleted "${resource.title}"`,
      });
    }
  };

  const scrollToExplorer = () => explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Editorial 4-card spotlight feed (latest real notices / papers / resources)
  const spotlightCards = useMemo(() => {
    const cards = [];
    announcements.slice(0, 2).forEach((a) => {
      cards.push({
        id: `ann-${a.id}`,
        tag: a.priority || 'Notice',
        secondaryTag: a.category || 'Announcement',
        title: a.title,
        subtitle: a.description || a.message || '',
        to: '/announcements',
        tone: 'emerald',
      });
    });
    researchPapers.slice(0, 1).forEach((p) => {
      cards.push({
        id: `pap-${p.id}`,
        tag: 'Research',
        secondaryTag: p.researchField || 'Paper',
        title: p.title,
        subtitle: `By ${p.authors || 'Researchers'}`,
        to: `/research-papers/${p.id}`,
        tone: 'teal',
      });
    });
    academicResources.slice(0, 4 - cards.length).forEach((r) => {
      cards.push({
        id: `res-${r.id}`,
        tag: r.type || 'Academic',
        secondaryTag: r.department || 'Department',
        title: r.title,
        subtitle: `${r.faculty || ''} · ${r.studyYearLabel || 'University Resource'}`,
        to: `/resource/${r.id}`,
        tone: 'sage',
      });
    });
    return cards.slice(0, 4);
  }, [announcements, researchPapers, academicResources]);

  return (
    <div className="home-page">
      {/* ATMOSPHERIC DEEP-EMERALD EDITORIAL HERO */}
      <section className="editorial-hero">
        <div className="editorial-hero-glow" aria-hidden="true"></div>
        <div className="container editorial-hero-inner">
          <div className="editorial-hero-eyebrow">
            <img src="/comilla-university-logo.webp" alt="University emblem" className="hero-uni-crest" />
            <span>UNIVERSITY RESOURCE HUB · URH</span>
          </div>

          <h1 className="editorial-hero-title">
            Empowering Academic Discovery &amp; Research Sharing
          </h1>

          <p className="editorial-hero-sub">
            Centralized platform for Faculty &amp; Semester academic notes, General skill topics, Research papers, Academic routines, University notices, and Student Q&amp;A.
          </p>

          <div className="editorial-search-bar">
            <IconSearch size={19} />
            <input
              type="text"
              placeholder="Search academic notes, general topics, research papers, or Q&A..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button type="button" className="search-clear" onClick={() => setSearchTerm('')} aria-label="Clear search">
                ×
              </button>
            )}
          </div>

          <div className="editorial-hero-actions">
            <button type="button" className="btn-lime-pill" onClick={scrollToExplorer}>
              Explore Academic Library
            </button>
            <Link to={user ? '/upload' : '/login'} className="btn-glass-pill">
              {user ? '+ Upload Resource' : 'Sign In to Contribute'}
            </Link>
          </div>
        </div>
      </section>

      {/* CRISP WHITE 4-COLUMN SPOTLIGHT STRIP */}
      <section className="editorial-white-band">
        <div className="container">
          <div className="editorial-band-head">
            <h2>Latest Highlights &amp; Notices</h2>
            <div className="heading-actions">
              <Link to="/announcements" className="btn-ghost btn-sm">Announcements →</Link>
              <Link to="/routines" className="btn-ghost btn-sm">Routines →</Link>
            </div>
          </div>

          <div className="spotlight-grid-4">
            {spotlightCards.length === 0 ? (
              <div className="modern-empty" style={{ gridColumn: '1 / -1' }}>
                <p>No resources or notices published yet. Upload the first academic note or notice to populate this feed.</p>
              </div>
            ) : (
              spotlightCards.map((c) => (
                <Link key={c.id} to={c.to} className="spotlight-card">
                  <div className={`spotlight-cover tone-${c.tone}`}>
                    <span className="spotlight-cover-label">{c.tag}</span>
                  </div>
                  <div className="spotlight-body">
                    <h3>{c.title}</h3>
                    <p>{c.subtitle}</p>
                    <div className="spotlight-tags">
                      <span className="meta-chip">{c.tag}</span>
                      <span className="meta-chip">{c.secondaryTag}</span>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>

          <div className="centered-band-cta">
            <button type="button" className="btn-emerald-pill" onClick={scrollToExplorer}>
              Browse All Academic Resources
            </button>
          </div>
        </div>
      </section>

      {/* DEEP EMERALD EDITORIAL BAND: THREE SEPARATED PLATFORM PILLARS */}
      <section className="editorial-emerald-band">
        <div className="container editorial-split-grid">
          <div className="editorial-split-left">
            <span className="eyebrow-lime">PLATFORM ARCHITECTURE</span>
            <h2>Three Dedicated Resource Libraries</h2>
            <p>
              University Resource Hub (URH) keeps semester coursework, cross-disciplinary skills, and research publications cleanly separated so every student finds exactly what they need without clutter.
            </p>
            <div className="emerald-kpi-row">
              <div><strong>{academicResources.length}</strong><span>Academic</span></div>
              <div><strong>{generalResources.length}</strong><span>General</span></div>
              <div><strong>{researchPapers.length}</strong><span>Research Library</span></div>
              <div><strong>{routines.length}</strong><span>Routines</span></div>
            </div>
          </div>

          <div className="editorial-split-divider" aria-hidden="true">
            <span className="divider-dot"></span>
          </div>

          <div className="editorial-split-right">
            <Link to="/faculties" className="emerald-pillar-item">
              <span className="emerald-pillar-icon">🏛️</span>
              <div>
                <h3>01. Academic Resources</h3>
                <p>Faculty → Department → Year 1–4 → Semester 1–8 → Notes, Books, Slides, Lab Reports &amp; Past Papers.</p>
                <span className="pillar-link-label">{facultiesList.length} Faculties · Open Hierarchy →</span>
              </div>
            </Link>

            <Link to="/general-resources" className="emerald-pillar-item">
              <span className="emerald-pillar-icon">💡</span>
              <div>
                <h3>02. General Resources &amp; Topics</h3>
                <p>Programming, AI, Machine Learning, Web Dev, Cybersecurity, Design, Career &amp; Freelancing ({generalTopicsList.length} topics).</p>
                <span className="pillar-link-label">Explore General Topics →</span>
              </div>
            </Link>

            <Link to="/research-papers" className="emerald-pillar-item">
              <span className="emerald-pillar-icon">📑</span>
              <div>
                <h3>03. Research Library</h3>
                <p>Share preprints &amp; academic papers with abstracts, authors, DOIs, keywords, PDF preview, and Admin verification.</p>
                <span className="pillar-link-label">Open Research Library →</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* WHITE ACADEMIC EXPLORER / GLOBAL SEARCH */}
      <main className="container resource-explorer" ref={explorerRef}>
        {searchQ ? (
          <>
            <div className="discovery-tabs-bar">
              <div className="discovery-tabs">
                <button type="button" className={`discovery-tab ${searchAreaTab === 'academic' ? 'active' : ''}`} onClick={() => setSearchAreaTab('academic')}>
                  Academic ({filteredAcademic.length})
                </button>
                <button type="button" className={`discovery-tab ${searchAreaTab === 'general' ? 'active' : ''}`} onClick={() => setSearchAreaTab('general')}>
                  General ({matchedGeneral.length})
                </button>
                <button type="button" className={`discovery-tab ${searchAreaTab === 'research' ? 'active' : ''}`} onClick={() => setSearchAreaTab('research')}>
                  Research Papers ({matchedPapers.length})
                </button>
                <button type="button" className={`discovery-tab ${searchAreaTab === 'qa' ? 'active' : ''}`} onClick={() => setSearchAreaTab('qa')}>
                  Q&amp;A ({matchedQuestions.length})
                </button>
              </div>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setSearchTerm('')}>Clear Search</button>
            </div>

            {searchAreaTab === 'general' && (
              <div className="modern-resource-grid">
                {matchedGeneral.length === 0 ? <div className="modern-empty"><p>No matching general resources.</p></div> : matchedGeneral.map((g) => (
                  <article key={g.id} className="modern-resource-card">
                    <div className="resource-card-top">
                      <span className="resource-type-badge">{g.resourceType || 'General'}</span>
                      <span className="meta-chip">{g.topicName}</span>
                    </div>
                    <h3 className="card-title">{g.title}</h3>
                    <p className="card-desc-excerpt">{g.description}</p>
                    <Link to={`/general-resources?open=${g.id}`} className="btn-primary resource-view-button">Open in General →</Link>
                  </article>
                ))}
              </div>
            )}

            {searchAreaTab === 'research' && (
              <div className="modern-resource-grid">
                {matchedPapers.length === 0 ? <div className="modern-empty"><p>No matching research papers.</p></div> : matchedPapers.map((p) => (
                  <article key={p.id} className="modern-resource-card">
                    <div className="resource-card-top">
                      <span className="resource-type-badge type-book">{p.researchField}</span>
                      <span className="meta-chip">{p.verificationStatus || 'Unverified Submission'}</span>
                    </div>
                    <h3 className="card-title"><Link to={`/research-papers/${p.id}`}>{p.title}</Link></h3>
                    <p className="muted-text">Authors: {p.authors}</p>
                    <Link to={`/research-papers/${p.id}`} className="btn-primary resource-view-button">View Paper →</Link>
                  </article>
                ))}
              </div>
            )}

            {searchAreaTab === 'qa' && (
              <div className="qa-list">
                {matchedQuestions.length === 0 ? <div className="modern-empty"><p>No matching Q&amp;A threads.</p></div> : matchedQuestions.map((q) => (
                  <Link key={q.id} to={`/queries/${q.id}`} className="qa-card">
                    <div className="qa-body-col">
                      <h3>{q.title}</h3>
                      <span className="muted-text">{q.answerCount || 0} answers · {formatRelativeTime(q.createdAt)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        ) : null}

        {(!searchQ || searchAreaTab === 'academic') && (
          <>
            <div className="section-heading">
              <div>
                <span className="section-eyebrow">ACADEMIC REPOSITORY</span>
                <h2>Academic Resources Explorer</h2>
                <p>Filter by Faculty, Department, Study Year, Semester, and Resource Type.</p>
              </div>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="compact-select">
                <option value="newest">Sort: Latest Uploads</option>
                <option value="popular">Sort: Most Popular</option>
                <option value="downloads">Sort: Most Downloaded</option>
                <option value="likes">Sort: Most Liked</option>
                <option value="views">Sort: Most Viewed</option>
              </select>
            </div>

            <section className="filter-panel">
              {/* FACULTY BUTTONS (6 Faculties + All) */}
              <div className="faculty-filter-block">
                <span className="filter-block-label">FACULTIES</span>
                <div className="pills faculty-btn-strip">
                  <button
                    type="button"
                    className={`pill faculty-pill-btn ${!selectedFaculty ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedFaculty('');
                      setSelectedDepartment('');
                    }}
                  >
                    All Faculties
                  </button>
                  {facultiesList.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`pill faculty-pill-btn ${selectedFaculty === f.name ? 'active' : ''}`}
                      onClick={() => {
                        if (selectedFaculty === f.name) {
                          setSelectedFaculty('');
                          setSelectedDepartment('');
                        } else {
                          setSelectedFaculty(f.name);
                          setSelectedDepartment('');
                        }
                      }}
                    >
                      <span>{f.icon || '🏛️'}</span>
                      <span>{f.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* CORRESPONDING DEPARTMENT BUTTONS WHEN A FACULTY IS SELECTED */}
              {selectedFaculty && deptList.length > 0 && (
                <div className="dept-filter-block">
                  <div className="dept-filter-head">
                    <span className="filter-block-label">
                      DEPARTMENTS IN {selectedFaculty.toUpperCase()}
                    </span>
                    {facObj && (
                      <Link to={`/faculties/${facObj.slug || facObj.id}`} className="dept-page-shortcut">
                        Open Faculty Page →
                      </Link>
                    )}
                  </div>
                  <div className="pills dept-btn-strip">
                    <button
                      type="button"
                      className={`pill modern-pill ${!selectedDepartment ? 'active' : ''}`}
                      onClick={() => setSelectedDepartment('')}
                    >
                      All Departments
                    </button>
                    {deptList.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`pill modern-pill ${selectedDepartment === d.name ? 'active' : ''}`}
                        onClick={() =>
                          setSelectedDepartment(selectedDepartment === d.name ? '' : d.name)
                        }
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="modern-filters-2">
                <label className="filter-field">
                  <span>ACADEMIC YEAR</span>
                  <select value={selectedYear} onChange={(e) => { setSelectedYear(e.target.value); setSelectedSemester(''); }}>
                    <option value="">All Years (1–4)</option>
                    {STUDY_YEARS.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </label>

                <label className="filter-field">
                  <span>SEMESTER</span>
                  <select value={selectedSemester} onChange={(e) => setSelectedSemester(e.target.value)}>
                    <option value="">All Semesters (1–8)</option>
                    {availableSemesters.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
              </div>

              <div className="type-filter-area">
                <span className="filter-block-label">RESOURCE TYPE</span>
                <div className="pills">
                  {['All', ...ACADEMIC_RESOURCE_TYPES].map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`pill modern-pill ${selectedType === t ? 'active' : ''}`}
                      onClick={() => setSelectedType(t)}
                    >
                      {t === 'All' ? 'All Types' : t}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {loading ? (
              <div className="modern-loading"><div className="loading-spinner"></div><p>Loading academic resources...</p></div>
            ) : filteredAcademic.length === 0 ? (
              <div className="modern-empty">
                <h3>No academic resources match these filters</h3>
                <button type="button" className="btn-primary" onClick={() => {
                  setSelectedFaculty(''); setSelectedDepartment(''); setSelectedYear(''); setSelectedSemester(''); setSelectedType('All');
                }}>
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="modern-resource-grid">
                {filteredAcademic.map((r) => (
                  <ResourceCard
                    key={r.id}
                    resource={r}
                    onDelete={handleDelete}
                    onBookmarkClick={setBookmarkTarget}
                  />
                ))}
              </div>
            )}
          </>
        )}

        <footer className="urh-footer">
          <div className="urh-footer-brand">
            <strong>UNIVERSITY RESOURCE HUB (URH)</strong>
            <span>Academic Resources · General Topics · Research Papers · Routines · Notices · Q&amp;A</span>
          </div>
          <div className="urh-footer-links">
            <Link to="/faculties">Faculties</Link>
            <Link to="/general-resources">General</Link>
            <Link to="/research-papers">Research Library</Link>
            <Link to="/routines">Routines</Link>
            <Link to="/announcements">Announcements</Link>
            <Link to="/queries">Q&amp;A</Link>
          </div>
        </footer>
      </main>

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

export default Home;
