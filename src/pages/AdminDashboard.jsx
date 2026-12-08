import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_PRIORITIES,
  PAPER_VERIFICATION_STATUSES,
  ROUTINE_TYPES,
  STUDY_YEARS,
  getSemestersForYear,
} from '../data/academics';
import { REPORT_STATUSES } from '../utils/roles';
import { validateResourceFile } from '../utils/fileValidation';
import { calculatePopularityScore, formatRelativeTime } from '../utils/interactions';
import { createNotification, logAdminAction } from '../utils/notifications';
import { IconShieldCheck } from '../components/Icons';

const CLOUD_NAME = 'bsgod5be';
const UPLOAD_PRESET = 'resource_hub_uploads';

const ADMIN_SECTIONS = [
  { id: 'overview', path: '/admin', label: 'Overview' },
  { id: 'users', path: '/admin/users', label: 'Users' },
  { id: 'resources', path: '/admin/resources', label: 'Academic Resources' },
  { id: 'general-resources', path: '/admin/general-resources', label: 'General Resources' },
  { id: 'research-papers', path: '/admin/research-papers', label: 'Research Papers' },
  { id: 'reports', path: '/admin/reports', label: 'Reports' },
  { id: 'faculties', path: '/admin/faculties', label: 'Faculties' },
  { id: 'departments', path: '/admin/departments', label: 'Departments' },
  { id: 'academic-years', path: '/admin/academic-years', label: 'Academic Years' },
  { id: 'semesters', path: '/admin/semesters', label: 'Semesters' },
  { id: 'topics', path: '/admin/topics', label: 'General Topics' },
  { id: 'research-fields', path: '/admin/research-fields', label: 'Research Fields' },
  { id: 'routines', path: '/admin/routines', label: 'Routines' },
  { id: 'announcements', path: '/admin/announcements', label: 'Announcements' },
  { id: 'comments', path: '/admin/comments', label: 'Q&A & Comments' },
  { id: 'settings', path: '/admin/settings', label: 'Settings' },
  { id: 'activity-logs', path: '/admin/activity-logs', label: 'Activity Logs' },
];

function AdminDashboard() {
  const { section } = useParams();
  const navigate = useNavigate();
  const activeSection = section || 'overview';
  const { user, userProfile, isAdmin, facultiesList, generalTopicsList, researchFieldsList, platformSettings } = useAuth();

  const [usersList, setUsersList] = useState([]);
  const [academic, setAcademic] = useState([]);
  const [general, setGeneral] = useState([]);
  const [papers, setPapers] = useState([]);
  const [reports, setReports] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [queries, setQueries] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [customSemesters, setCustomSemesters] = useState([]);

  const [searchText, setSearchText] = useState('');

  // Form states
  const [facName, setFacName] = useState('');
  const [facDesc, setFacDesc] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptFacId, setDeptFacId] = useState('science');
  const [deptDesc, setDeptDesc] = useState('');
  const [topicName, setTopicName] = useState('');
  const [topicDesc, setTopicDesc] = useState('');
  const [topicSubs, setTopicSubs] = useState('');
  const [fieldName, setFieldName] = useState('');
  const [fieldTopics, setFieldTopics] = useState('');

  // Routine form
  const [rtTitle, setRtTitle] = useState('');
  const [rtFac, setRtFac] = useState('');
  const [rtDept, setRtDept] = useState('');
  const [rtYear, setRtYear] = useState('year-1');
  const [rtSem, setRtSem] = useState('semester-1');
  const [rtType, setRtType] = useState(ROUTINE_TYPES[0]);
  const [rtDateRange, setRtDateRange] = useState('');
  const [rtDesc, setRtDesc] = useState('');
  const [rtStatus, setRtStatus] = useState('Published');
  const [rtFile, setRtFile] = useState(null);
  const [rtSaving, setRtSaving] = useState(false);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annDesc, setAnnDesc] = useState('');
  const [annCat, setAnnCat] = useState(ANNOUNCEMENT_CATEGORIES[0]);
  const [annPriority, setAnnPriority] = useState('Normal');
  const [annAudience, setAnnAudience] = useState('Everyone');
  const [annFac, setAnnFac] = useState('');
  const [annDept, setAnnDept] = useState('');
  const [annExpiry, setAnnExpiry] = useState('');
  const [annStatus, setAnnStatus] = useState('Published');
  const [annPinned, setAnnPinned] = useState(false);
  const [annFile, setAnnFile] = useState(null);

  // Settings
  const [maxFileMb, setMaxFileMb] = useState(platformSettings?.maxFileSizeMb || 9);
  const [requireApproval, setRequireApproval] = useState(Boolean(platformSettings?.requireApproval));

  useEffect(() => {
    if (!isAdmin) return;
    const unsubs = [
      onSnapshot(collection(db, 'users'), (s) => setUsersList(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'resources'), orderBy('createdAt', 'desc')), (s) => setAcademic(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'generalResources'), orderBy('createdAt', 'desc')), (s) => setGeneral(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'researchPapers'), orderBy('createdAt', 'desc')), (s) => setPapers(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'reports'), orderBy('createdAt', 'desc')), (s) => setReports(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'routines'), orderBy('createdAt', 'desc')), (s) => setRoutines(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'announcements'), orderBy('createdAt', 'desc')), (s) => setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'queries'), orderBy('createdAt', 'desc')), (s) => setQueries(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc')), (s) => setAdminLogs(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(collection(db, 'semesters'), (s) => setCustomSemesters(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
    ];
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  // Computed real statistics
  const allItems = useMemo(() => [...academic, ...general, ...papers], [academic, general, papers]);
  const stats = useMemo(() => ({
    totalUsers: usersList.length,
    activeUsers: usersList.filter((u) => (u.accountStatus || 'active') === 'active').length,
    suspendedUsers: usersList.filter((u) => u.accountStatus === 'suspended' || u.accountStatus === 'banned').length,
    academicCount: academic.length,
    generalCount: general.length,
    paperCount: papers.length,
    totalDownloads: allItems.reduce((a, x) => a + Number(x.downloadCount || 0), 0),
    totalViews: allItems.reduce((a, x) => a + Number(x.viewCount || 0), 0),
    totalLikes: allItems.reduce((a, x) => a + Number(x.likeCount || 0), 0),
    totalBookmarks: allItems.reduce((a, x) => a + Number(x.bookmarkCount || 0), 0),
    totalComments: allItems.reduce((a, x) => a + Number(x.commentCount || 0), 0),
    totalReports: reports.length,
    pendingReports: reports.filter((r) => r.status === 'Pending').length,
    publishedAnnouncements: announcements.filter((a) => (a.status || 'Published') === 'Published').length,
    publishedRoutines: routines.filter((r) => (r.status || 'Published') === 'Published').length,
  }), [usersList, academic, general, papers, allItems, reports, announcements, routines]);

  if (!user || !isAdmin) {
    return (
      <div className="page-shell">
        <div className="modern-empty">
          <h2>403 — Admin Access Required</h2>
          <p>Only authenticated administrators can access URH Admin routes.</p>
          <Link to="/admin/login" className="btn-primary">Admin Login</Link>
        </div>
      </div>
    );
  }

  const adminName = userProfile?.username || user.email;

  const uploadToCloudinary = (file) =>
    new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('upload_preset', UPLOAD_PRESET);
      fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, { method: 'POST', body: fd })
        .then((r) => r.json())
        .then((d) => (d.secure_url ? resolve(d.secure_url) : reject(new Error('Upload failed'))))
        .catch(reject);
    });

  const handleUserStatus = async (u, nextStatus) => {
    if (u.id === user.uid) return alert('You cannot suspend your own active admin session.');
    if (!window.confirm(`Set "${u.username || u.email}" account status to ${nextStatus}?`)) return;
    await updateDoc(doc(db, 'users', u.id), { accountStatus: nextStatus });
    await logAdminAction({
      adminId: user.uid,
      adminName,
      action: `USER_${nextStatus.toUpperCase()}`,
      targetType: 'users',
      targetId: u.id,
      details: `Updated ${u.email} status to ${nextStatus}`,
    });
  };

  const handleDeleteFaculty = async (fac) => {
    const inUse = academic.some((r) => r.faculty === fac.name || r.facultyId === fac.id);
    if (inUse) {
      alert(`Cannot delete "${fac.name}" because resources exist under this faculty. Reassign or remove them first.`);
      return;
    }
    if (!window.confirm(`Delete faculty "${fac.name}"?`)) return;
    await deleteDoc(doc(db, 'faculties', fac.id));
    await logAdminAction({ adminId: user.uid, adminName, action: 'DELETE_FACULTY', targetType: 'faculties', targetId: fac.id, details: `Deleted ${fac.name}` });
  };

  const handleDeleteDepartment = async (dept) => {
    const inUse = academic.some((r) => r.department === dept.name || r.departmentId === dept.id);
    if (inUse) {
      alert(`Cannot delete "${dept.name}" because resources exist in this department.`);
      return;
    }
    if (!window.confirm(`Delete department "${dept.name}"?`)) return;
    await deleteDoc(doc(db, 'departments', dept.id));
    await logAdminAction({ adminId: user.uid, adminName, action: 'DELETE_DEPARTMENT', targetType: 'departments', targetId: dept.id, details: `Deleted ${dept.name}` });
  };

  const handlePublishRoutine = async (e) => {
    e.preventDefault();
    if (!rtTitle.trim()) return;
    setRtSaving(true);
    try {
      let fileUrl = '';
      if (rtFile) {
        const isImg = rtFile.type?.startsWith('image/');
        const check = await validateResourceFile(rtFile, isImg ? 'Image' : 'PDF', Number(platformSettings?.maxFileSizeMb || 9));
        if (!check.valid) return alert(check.message);
        fileUrl = await uploadToCloudinary(rtFile);
      }
      await addDoc(collection(db, 'routines'), {
        title: rtTitle.trim(),
        faculty: rtFac,
        department: rtDept,
        studyYear: rtYear,
        semesterId: rtSem,
        routineType: rtType,
        dateRange: rtDateRange.trim(),
        description: rtDesc.trim(),
        fileUrl,
        status: rtStatus,
        publishedAt: serverTimestamp(),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });
      await logAdminAction({ adminId: user.uid, adminName, action: 'CREATE_ROUTINE', targetType: 'routines', details: `Created routine "${rtTitle}" (${rtStatus})` });
      setRtTitle(''); setRtDesc(''); setRtDateRange(''); setRtFile(null);
    } finally {
      setRtSaving(false);
    }
  };

  const handlePublishAnnouncement = async (e) => {
    e.preventDefault();
    if (!annTitle.trim() || !annDesc.trim()) return;
    let attachmentUrl = '';
    if (annFile) attachmentUrl = await uploadToCloudinary(annFile);
    await addDoc(collection(db, 'announcements'), {
      title: annTitle.trim(),
      description: annDesc.trim(),
      category: annCat,
      priority: annPriority,
      targetAudience: annAudience,
      faculty: annAudience !== 'Everyone' ? annFac : '',
      department: annAudience === 'Department' ? annDept : '',
      expiryDate: annExpiry,
      status: annStatus,
      isPinned: annPinned,
      attachmentUrl,
      allowComments: true,
      commentCount: 0,
      publishedAt: serverTimestamp(),
      createdBy: user.uid,
      createdByName: adminName,
      createdAt: serverTimestamp(),
    });
    await logAdminAction({ adminId: user.uid, adminName, action: 'PUBLISH_ANNOUNCEMENT', targetType: 'announcements', details: `Announcement "${annTitle}" (${annPriority})` });
    setAnnTitle(''); setAnnDesc(''); setAnnFile(null);
  };

  const rtFacObj = facultiesList.find((f) => f.name === rtFac);
  const annFacObj = facultiesList.find((f) => f.name === annFac);

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <div className="split-card-head">
          <div>
            <span className="section-eyebrow">UNIVERSITY RESOURCE HUB · SINGLE ADMIN CONSOLE</span>
            <h1><IconShieldCheck size={24} /> URH Admin Dashboard</h1>
            <p>Full administrative governance for <strong>{adminName}</strong> (role: <span className="role-pill-mini role-admin">admin</span>)</p>
          </div>
          <Link to="/" className="btn-ghost">← Public Platform</Link>
        </div>
      </div>

      <div className="admin-layout">
        <aside className="admin-sidebar">
          {ADMIN_SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`admin-nav-btn ${activeSection === s.id ? 'active' : ''}`}
              onClick={() => navigate(s.path)}
            >
              {s.label}
              {s.id === 'reports' && stats.pendingReports > 0 ? ` (${stats.pendingReports})` : ''}
            </button>
          ))}
        </aside>

        <div className="admin-content">
          {/* OVERVIEW */}
          {activeSection === 'overview' && (
            <div className="admin-panel-section">
              <h2>Platform Statistics (Live Database Totals)</h2>
              <div className="dashboard-kpi-grid">
                <div className="kpi-card"><span>Users</span><strong>{stats.totalUsers}</strong><small>{stats.activeUsers} active · {stats.suspendedUsers} suspended</small></div>
                <div className="kpi-card"><span>Academic Resources</span><strong>{stats.academicCount}</strong><small>Faculty → Semester</small></div>
                <div className="kpi-card"><span>General Resources</span><strong>{stats.generalCount}</strong><small>Topics &amp; Skills</small></div>
                <div className="kpi-card"><span>Research Papers</span><strong>{stats.paperCount}</strong><small>Library Submissions</small></div>
                <div className="kpi-card"><span>Downloads &amp; Views</span><strong>{stats.totalDownloads}</strong><small>{stats.totalViews} total views</small></div>
                <div className="kpi-card"><span>Likes &amp; Bookmarks</span><strong>{stats.totalLikes}</strong><small>{stats.totalBookmarks} favorites · {stats.totalComments} comments</small></div>
                <div className="kpi-card"><span>Reports</span><strong>{stats.totalReports}</strong><small>{stats.pendingReports} pending review</small></div>
                <div className="kpi-card"><span>Notices &amp; Routines</span><strong>{stats.publishedAnnouncements + stats.publishedRoutines}</strong><small>{stats.publishedAnnouncements} notices · {stats.publishedRoutines} routines</small></div>
              </div>

              <div className="home-community-split" style={{ marginTop: 0 }}>
                <div className="split-card">
                  <h3>Popular Items Across URH</h3>
                  <div className="mini-list">
                    {[...allItems].sort((a, b) => calculatePopularityScore(b) - calculatePopularityScore(a)).slice(0, 5).map((item) => (
                      <div key={item.id} className="mini-list-item">
                        <strong>{item.title}</strong>
                        <span>{item.downloadCount || 0} downloads · {item.likeCount || 0} likes · {item.viewCount || 0} views</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="split-card">
                  <h3>Recent Admin Activity</h3>
                  <div className="mini-list">
                    {adminLogs.slice(0, 5).map((l) => (
                      <div key={l.id} className="mini-list-item">
                        <strong>{l.action}</strong>
                        <span>{l.details} · {formatRelativeTime(l.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* USERS */}
          {activeSection === 'users' && (
            <div className="admin-panel-section">
              <div className="split-card-head">
                <h2>User Management ({usersList.length})</h2>
                <input type="text" placeholder="Search name or email..." value={searchText} onChange={(e) => setSearchText(e.target.value)} style={{ maxWidth: '280px' }} />
              </div>
              <div className="leaderboard-table-card">
                <table className="modern-table">
                  <thead>
                    <tr><th>User</th><th>Faculty / Dept</th><th>Role</th><th>Status</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {usersList
                      .filter((u) => !searchText.trim() || u.username?.toLowerCase().includes(searchText.toLowerCase()) || u.email?.toLowerCase().includes(searchText.toLowerCase()))
                      .map((u) => {
                        const st = u.accountStatus || 'active';
                        return (
                          <tr key={u.id}>
                            <td>
                              <Link to={`/profile/${u.id}`}><strong>{u.username || 'User'}</strong></Link>
                              <div className="muted-text">{u.email}</div>
                            </td>
                            <td>{u.faculty || '—'} {u.department ? `· ${u.department}` : ''}</td>
                            <td><span className={`role-pill-mini ${u.role === 'admin' ? 'role-admin' : 'role-student'}`}>{u.role || 'student'}</span></td>
                            <td><span className={`status-badge status-${st}`}>{st}</span></td>
                            <td>
                              <div className="table-actions">
                                {st !== 'active' && <button type="button" className="btn-ghost btn-sm" onClick={() => handleUserStatus(u, 'active')}>Reactivate</button>}
                                {st === 'active' && u.id !== user.uid && <button type="button" className="btn-danger-outline btn-sm" onClick={() => handleUserStatus(u, 'suspended')}>Suspend</button>}
                                {st !== 'banned' && u.id !== user.uid && <button type="button" className="btn-danger-solid btn-sm" onClick={() => handleUserStatus(u, 'banned')}>Ban</button>}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ACADEMIC RESOURCES */}
          {activeSection === 'resources' && (
            <div className="admin-panel-section">
              <h2>Academic Resources ({academic.length})</h2>
              <div className="library-list">
                {academic.map((r) => (
                  <div key={r.id} className="library-item-card">
                    <div className="library-item-main">
                      <div className="resource-badge-group">
                        <span className="resource-type-badge">{r.type}</span>
                        {r.isVerified && <span className="verified-badge">Verified</span>}
                        <span className={`status-badge status-${r.status || 'approved'}`}>{r.status || 'approved'}</span>
                      </div>
                      <h3><Link to={`/resource/${r.id}`}>{r.title}</Link></h3>
                      <p className="muted-text">{r.faculty} → {r.department} → {r.studyYearLabel} → {r.semesterLabel} · By {r.uploadedBy}</p>
                    </div>
                    <div className="library-item-actions">
                      <button type="button" className="btn-ghost btn-sm" onClick={async () => {
                        const next = !r.isVerified;
                        await updateDoc(doc(db, 'resources', r.id), { isVerified: next });
                        await logAdminAction({ adminId: user.uid, adminName, action: next ? 'VERIFY_RESOURCE' : 'UNVERIFY_RESOURCE', targetType: 'resources', targetId: r.id, details: r.title });
                      }}>{r.isVerified ? 'Unverify' : 'Verify'}</button>
                      <button type="button" className="btn-ghost btn-sm" onClick={async () => {
                        const next = r.status === 'approved' ? 'rejected' : 'approved';
                        await updateDoc(doc(db, 'resources', r.id), { status: next });
                        if (r.ownerId) await createNotification({ recipientId: r.ownerId, type: 'status', title: `Resource ${next}`, message: `"${r.title}" was marked ${next}.`, link: `/resource/${r.id}` });
                      }}>{r.status === 'approved' ? 'Reject' : 'Approve'}</button>
                      <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                        if (!window.confirm(`Delete "${r.title}"?`)) return;
                        await deleteDoc(doc(db, 'resources', r.id));
                        await logAdminAction({ adminId: user.uid, adminName, action: 'DELETE_RESOURCE', targetType: 'resources', targetId: r.id, details: r.title });
                      }}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* GENERAL RESOURCES */}
          {activeSection === 'general-resources' && (
            <div className="admin-panel-section">
              <h2>General Resources ({general.length})</h2>
              <div className="library-list">
                {general.map((g) => (
                  <div key={g.id} className="library-item-card">
                    <div className="library-item-main">
                      <span className="resource-type-badge">{g.topicName}</span>
                      <h3><Link to={`/general-resources?open=${g.id}`}>{g.title}</Link></h3>
                      <p className="muted-text">{g.resourceType} · By {g.uploadedBy}</p>
                    </div>
                    <div className="library-item-actions">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => updateDoc(doc(db, 'generalResources', g.id), { isVerified: !g.isVerified })}>
                        {g.isVerified ? 'Unverify' : 'Verify'}
                      </button>
                      <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                        if (!window.confirm(`Delete "${g.title}"?`)) return;
                        await deleteDoc(doc(db, 'generalResources', g.id));
                        await logAdminAction({ adminId: user.uid, adminName, action: 'DELETE_GENERAL', targetType: 'generalResources', targetId: g.id, details: g.title });
                      }}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RESEARCH PAPERS */}
          {activeSection === 'research-papers' && (
            <div className="admin-panel-section">
              <h2>Research Papers Moderation ({papers.length})</h2>
              <div className="library-list">
                {papers.map((p) => (
                  <div key={p.id} className="library-item-card">
                    <div className="library-item-main">
                      <span className="resource-type-badge type-book">{p.researchField}</span>
                      <h3><Link to={`/research-papers/${p.id}`}>{p.title}</Link></h3>
                      <p className="muted-text">Authors: {p.authors} · Uploaded by {p.uploadedBy}</p>
                    </div>
                    <div className="library-item-actions">
                      <select
                        value={p.verificationStatus || 'Unverified Submission'}
                        onChange={async (e) => {
                          const v = e.target.value;
                          await updateDoc(doc(db, 'researchPapers', p.id), { verificationStatus: v });
                          await logAdminAction({ adminId: user.uid, adminName, action: 'VERIFY_RESEARCH_PAPER', targetType: 'researchPapers', targetId: p.id, details: `${p.title} → ${v}` });
                        }}
                        className="compact-select"
                      >
                        {PAPER_VERIFICATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                        if (!window.confirm(`Delete paper "${p.title}"?`)) return;
                        await deleteDoc(doc(db, 'researchPapers', p.id));
                        await logAdminAction({ adminId: user.uid, adminName, action: 'DELETE_RESEARCH_PAPER', targetType: 'researchPapers', targetId: p.id, details: p.title });
                      }}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* REPORTS */}
          {activeSection === 'reports' && (
            <div className="admin-panel-section">
              <h2>Reports Review ({reports.length})</h2>
              <div className="library-list">
                {reports.map((rep) => (
                  <div key={rep.id} className="library-item-card">
                    <div className="library-item-main">
                      <div className="resource-badge-group">
                        <span className="resource-type-badge type-pdf">{rep.reason}</span>
                        <span className="meta-chip">{rep.targetType}</span>
                        <span className="status-badge status-pending">{rep.status}</span>
                      </div>
                      <h3>{rep.targetTitle}</h3>
                      {rep.description && <p>{rep.description}</p>}
                      <span className="muted-text">Reported by {rep.reporterName} · {formatRelativeTime(rep.createdAt)}</span>
                    </div>
                    <div className="library-item-actions">
                      {REPORT_STATUSES.map((st) => (
                        <button key={st} type="button" className={`btn-sm ${rep.status === st ? 'btn-primary' : 'btn-ghost'}`} onClick={async () => {
                          await updateDoc(doc(db, 'reports', rep.id), { status: st, reviewedBy: adminName, reviewedAt: serverTimestamp() });
                          await logAdminAction({ adminId: user.uid, adminName, action: `REPORT_${st.toUpperCase()}`, targetType: 'reports', targetId: rep.id, details: rep.targetTitle });
                          if (rep.reportedBy) await createNotification({ recipientId: rep.reportedBy, type: 'report', title: 'Report Reviewed', message: `Report on "${rep.targetTitle}" updated to ${st}.`, link: '/notifications' });
                        }}>{st}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FACULTIES */}
          {activeSection === 'faculties' && (
            <div className="admin-panel-section">
              <h2>Manage Faculties</h2>
              <form className="upload-form-card" onSubmit={async (e) => {
                e.preventDefault();
                if (!facName.trim()) return;
                const id = facName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
                await setDoc(doc(db, 'faculties', id), { id, slug: id, name: facName.trim(), shortName: facName.trim(), description: facDesc.trim(), icon: '🏛️' });
                await logAdminAction({ adminId: user.uid, adminName, action: 'ADD_FACULTY', targetType: 'faculties', targetId: id, details: facName.trim() });
                setFacName(''); setFacDesc('');
              }}>
                <div className="form-grid-2">
                  <label>Faculty Name *<input type="text" value={facName} onChange={(e) => setFacName(e.target.value)} required /></label>
                  <label>Description<input type="text" value={facDesc} onChange={(e) => setFacDesc(e.target.value)} /></label>
                </div>
                <button type="submit" className="btn-primary">Save Faculty</button>
              </form>
              <div className="library-list">
                {facultiesList.map((f) => (
                  <div key={f.id} className="library-item-card">
                    <div className="library-item-main">
                      <h3>{f.name}</h3>
                      <p className="muted-text">{f.departments?.length || 0} departments</p>
                    </div>
                    <button type="button" className="btn-danger-outline btn-sm" onClick={() => handleDeleteFaculty(f)}>Delete</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DEPARTMENTS */}
          {activeSection === 'departments' && (
            <div className="admin-panel-section">
              <h2>Manage Departments</h2>
              <form className="upload-form-card" onSubmit={async (e) => {
                e.preventDefault();
                if (!deptName.trim()) return;
                const id = deptName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
                const parent = facultiesList.find((f) => f.id === deptFacId);
                await setDoc(doc(db, 'departments', id), { id, slug: id, name: deptName.trim(), shortName: deptName.trim().slice(0, 6).toUpperCase(), facultyId: deptFacId, facultyName: parent?.name || '', description: deptDesc.trim() });
                await logAdminAction({ adminId: user.uid, adminName, action: 'ADD_DEPARTMENT', targetType: 'departments', targetId: id, details: deptName.trim() });
                setDeptName(''); setDeptDesc('');
              }}>
                <div className="form-grid-3">
                  <label>Faculty<select value={deptFacId} onChange={(e) => setDeptFacId(e.target.value)}>{facultiesList.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
                  <label>Department Name *<input type="text" value={deptName} onChange={(e) => setDeptName(e.target.value)} required /></label>
                  <label>Description<input type="text" value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} /></label>
                </div>
                <button type="submit" className="btn-primary">Add Department</button>
              </form>
              <div className="library-list">
                {facultiesList.flatMap((f) => (f.departments || []).map((d) => ({ ...d, parentFac: f.name }))).map((d) => (
                  <div key={d.id} className="library-item-card">
                    <div className="library-item-main">
                      <h3>{d.name}</h3>
                      <p className="muted-text">{d.parentFac}</p>
                    </div>
                    <button type="button" className="btn-danger-outline btn-sm" onClick={() => handleDeleteDepartment(d)}>Delete</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ACADEMIC YEARS & SEMESTERS */}
          {(activeSection === 'academic-years' || activeSection === 'semesters') && (
            <div className="admin-panel-section">
              <h2>Academic Years &amp; Semesters Structure</h2>
              <div className="years-grid">
                {STUDY_YEARS.map((y) => (
                  <div key={y.id} className="year-card">
                    <h3>{y.name} ({y.label})</h3>
                    {getSemestersForYear(y.id, customSemesters).map((s) => (
                      <div key={s.id} className="meta-chip" style={{ marginBottom: '4px' }}>{s.name}</div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* GENERAL TOPICS */}
          {activeSection === 'topics' && (
            <div className="admin-panel-section">
              <h2>General Resource Topics ({generalTopicsList.length})</h2>
              <form className="upload-form-card" onSubmit={async (e) => {
                e.preventDefault();
                if (!topicName.trim()) return;
                const id = topicName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
                await setDoc(doc(db, 'generalTopics', id), { id, slug: id, name: topicName.trim(), description: topicDesc.trim(), subtopics: topicSubs.split(',').map((s) => s.trim()).filter(Boolean), icon: '📁' });
                await logAdminAction({ adminId: user.uid, adminName, action: 'SAVE_TOPIC', targetType: 'generalTopics', targetId: id, details: topicName.trim() });
                setTopicName(''); setTopicDesc(''); setTopicSubs('');
              }}>
                <div className="form-grid-3">
                  <label>Topic Name *<input type="text" value={topicName} onChange={(e) => setTopicName(e.target.value)} required /></label>
                  <label>Subtopics (comma-separated)<input type="text" value={topicSubs} onChange={(e) => setTopicSubs(e.target.value)} /></label>
                  <label>Description<input type="text" value={topicDesc} onChange={(e) => setTopicDesc(e.target.value)} /></label>
                </div>
                <button type="submit" className="btn-primary">Add / Update Topic</button>
              </form>
              <div className="library-list">
                {generalTopicsList.map((t) => (
                  <div key={t.id} className="library-item-card">
                    <div className="library-item-main"><h3>{t.icon} {t.name}</h3><p className="muted-text">{(t.subtopics || []).join(', ')}</p></div>
                    <button type="button" className="btn-danger-outline btn-sm" onClick={() => deleteDoc(doc(db, 'generalTopics', t.id))}>Remove Custom</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* RESEARCH FIELDS */}
          {activeSection === 'research-fields' && (
            <div className="admin-panel-section">
              <h2>Research Fields &amp; Subcategories ({researchFieldsList.length})</h2>
              <form className="upload-form-card" onSubmit={async (e) => {
                e.preventDefault();
                if (!fieldName.trim()) return;
                const id = fieldName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
                await setDoc(doc(db, 'researchFields', id), { id, name: fieldName.trim(), topics: fieldTopics.split(',').map((s) => s.trim()).filter(Boolean) });
                await logAdminAction({ adminId: user.uid, adminName, action: 'SAVE_RESEARCH_FIELD', targetType: 'researchFields', targetId: id, details: fieldName.trim() });
                setFieldName(''); setFieldTopics('');
              }}>
                <div className="form-grid-2">
                  <label>Research Field *<input type="text" value={fieldName} onChange={(e) => setFieldName(e.target.value)} required /></label>
                  <label>Topics (comma-separated)<input type="text" value={fieldTopics} onChange={(e) => setFieldTopics(e.target.value)} /></label>
                </div>
                <button type="submit" className="btn-primary">Save Research Field</button>
              </form>
              <div className="library-list">
                {researchFieldsList.map((f) => (
                  <div key={f.id} className="library-item-card">
                    <div className="library-item-main"><h3>{f.name}</h3><p className="muted-text">{(f.topics || []).join(', ')}</p></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ROUTINES */}
          {activeSection === 'routines' && (
            <div className="admin-panel-section">
              <h2>University Routines Management</h2>
              <form className="upload-form-card" onSubmit={handlePublishRoutine}>
                <div className="form-grid-2">
                  <label>Routine Title *<input type="text" placeholder="e.g. CSE Year 2 Midterm Routine" value={rtTitle} onChange={(e) => setRtTitle(e.target.value)} required /></label>
                  <label>Category<select value={rtType} onChange={(e) => setRtType(e.target.value)}>{ROUTINE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
                  <label>Faculty<select value={rtFac} onChange={(e) => { setRtFac(e.target.value); setRtDept(''); }}><option value="">All Faculties</option>{facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}</select></label>
                  <label>Department<select value={rtDept} onChange={(e) => setRtDept(e.target.value)} disabled={!rtFac}><option value="">All Departments</option>{(rtFacObj?.departments || []).map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}</select></label>
                  <label>Year<select value={rtYear} onChange={(e) => { setRtYear(e.target.value); setRtSem(getSemestersForYear(e.target.value)[0]?.id || ''); }}>{STUDY_YEARS.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
                  <label>Semester<select value={rtSem} onChange={(e) => setRtSem(e.target.value)}>{getSemestersForYear(rtYear).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                  <label>Date Range<input type="text" placeholder="e.g. Oct 12 – Oct 24, 2026" value={rtDateRange} onChange={(e) => setRtDateRange(e.target.value)} /></label>
                  <label>Status<select value={rtStatus} onChange={(e) => setRtStatus(e.target.value)}><option value="Published">Published</option><option value="Draft">Draft</option></select></label>
                </div>
                <label>Description<textarea rows={2} value={rtDesc} onChange={(e) => setRtDesc(e.target.value)} /></label>
                <label>Attachment (PDF or Image)<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setRtFile(e.target.files?.[0] || null)} /></label>
                <button type="submit" className="btn-primary" disabled={rtSaving}>{rtSaving ? 'Saving...' : 'Save Routine'}</button>
              </form>

              <div className="library-list">
                {routines.map((r) => (
                  <div key={r.id} className="library-item-card">
                    <div className="library-item-main">
                      <span className="resource-type-badge">{r.routineType}</span>
                      <span className="meta-chip" style={{ marginLeft: '6px' }}>{r.status}</span>
                      <h3>{r.title}</h3>
                    </div>
                    <div className="library-item-actions">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => updateDoc(doc(db, 'routines', r.id), { status: r.status === 'Published' ? 'Draft' : 'Published' })}>
                        {r.status === 'Published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button type="button" className="btn-danger-outline btn-sm" onClick={() => deleteDoc(doc(db, 'routines', r.id))}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ANNOUNCEMENTS */}
          {activeSection === 'announcements' && (
            <div className="admin-panel-section">
              <h2>Announcements &amp; Notices Management</h2>
              <form className="upload-form-card" onSubmit={handlePublishAnnouncement}>
                <div className="form-grid-2">
                  <label>Title *<input type="text" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} required /></label>
                  <label>Category<select value={annCat} onChange={(e) => setAnnCat(e.target.value)}>{ANNOUNCEMENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
                  <label>Priority<select value={annPriority} onChange={(e) => setAnnPriority(e.target.value)}>{ANNOUNCEMENT_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>
                  <label>Audience<select value={annAudience} onChange={(e) => setAnnAudience(e.target.value)}><option value="Everyone">Everyone</option><option value="Faculty">Faculty</option><option value="Department">Department</option></select></label>
                  {annAudience !== 'Everyone' && (
                    <label>Faculty<select value={annFac} onChange={(e) => setAnnFac(e.target.value)}><option value="">Select Faculty</option>{facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}</select></label>
                  )}
                  {annAudience === 'Department' && (
                    <label>Department<select value={annDept} onChange={(e) => setAnnDept(e.target.value)}><option value="">Select Dept</option>{(annFacObj?.departments || []).map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}</select></label>
                  )}
                  <label>Expiry Date (optional)<input type="date" value={annExpiry} onChange={(e) => setAnnExpiry(e.target.value)} /></label>
                  <label>Status<select value={annStatus} onChange={(e) => setAnnStatus(e.target.value)}><option value="Published">Published</option><option value="Draft">Draft</option><option value="Archived">Archived</option></select></label>
                </div>
                <label>Description *<textarea rows={3} value={annDesc} onChange={(e) => setAnnDesc(e.target.value)} required /></label>
                <label>Attachment (optional)<input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setAnnFile(e.target.files?.[0] || null)} /></label>
                <label className="pref-toggle"><input type="checkbox" checked={annPinned} onChange={(e) => setAnnPinned(e.target.checked)} /><span>Pin notice to top</span></label>
                <button type="submit" className="btn-primary">Save Announcement</button>
              </form>
              <div className="library-list">
                {announcements.map((a) => (
                  <div key={a.id} className="library-item-card">
                    <div className="library-item-main">
                      <span className="meta-chip">{a.priority} · {a.status || 'Published'}</span>
                      <h3>{a.title}</h3>
                    </div>
                    <div className="library-item-actions">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => updateDoc(doc(db, 'announcements', a.id), { isPinned: !a.isPinned })}>{a.isPinned ? 'Unpin' : 'Pin'}</button>
                      <button type="button" className="btn-danger-outline btn-sm" onClick={() => deleteDoc(doc(db, 'announcements', a.id))}>Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Q&A & COMMENTS */}
          {activeSection === 'comments' && (
            <div className="admin-panel-section">
              <h2>Q&amp;A Moderation ({queries.length})</h2>
              <div className="library-list">
                {queries.map((q) => (
                  <div key={q.id} className="library-item-card">
                    <div className="library-item-main">
                      <h3><Link to={`/queries/${q.id}`}>{q.title}</Link></h3>
                      <p className="muted-text">Asked by {q.askedBy} · {q.answerCount || 0} answers</p>
                    </div>
                    <button type="button" className="btn-danger-outline btn-sm" onClick={async () => {
                      if (!window.confirm('Delete question?')) return;
                      await deleteDoc(doc(db, 'queries', q.id));
                      await logAdminAction({ adminId: user.uid, adminName, action: 'DELETE_QUERY', targetType: 'queries', targetId: q.id, details: q.title });
                    }}>Delete</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {activeSection === 'settings' && (
            <div className="admin-panel-section">
              <h2>Platform Settings</h2>
              <form className="upload-form-card" onSubmit={async (e) => {
                e.preventDefault();
                await setDoc(doc(db, 'settings', 'platform'), { maxFileSizeMb: Number(maxFileMb), requireApproval, updatedAt: serverTimestamp() }, { merge: true });
                await logAdminAction({ adminId: user.uid, adminName, action: 'UPDATE_SETTINGS', targetType: 'settings', details: `maxFileSizeMb=${maxFileMb}, requireApproval=${requireApproval}` });
                alert('Platform settings saved!');
              }}>
                <label>Max File Upload Size (MB)<input type="number" min="1" max="50" value={maxFileMb} onChange={(e) => setMaxFileMb(e.target.value)} /></label>
                <label className="pref-toggle"><input type="checkbox" checked={requireApproval} onChange={(e) => setRequireApproval(e.target.checked)} /><span>Require Admin approval before new uploads appear publicly</span></label>
                <button type="submit" className="btn-primary">Save Settings</button>
              </form>
            </div>
          )}

          {/* ACTIVITY LOGS */}
          {activeSection === 'activity-logs' && (
            <div className="admin-panel-section">
              <h2>Admin Activity Logs ({adminLogs.length})</h2>
              <div className="library-list">
                {adminLogs.map((l) => (
                  <div key={l.id} className="library-item-card">
                    <div className="library-item-main">
                      <span className="course-code-pill">{l.action}</span>
                      <h3>{l.details}</h3>
                      <span className="muted-text">By {l.adminName} · {formatRelativeTime(l.createdAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;
