import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

function Leaderboard() {
  const [academic, setAcademic] = useState([]);
  const [general, setGeneral] = useState([]);
  const [papers, setPapers] = useState([]);
  const [queries, setQueries] = useState([]);

  useEffect(() => {
    const unsubs = [
      onSnapshot(collection(db, 'resources'), (s) => setAcademic(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(collection(db, 'generalResources'), (s) => setGeneral(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(collection(db, 'researchPapers'), (s) => setPapers(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
      onSnapshot(collection(db, 'queries'), (s) => setQueries(s.docs.map((d) => ({ id: d.id, ...d.data() }))), () => {}),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  // Transparent point formula:
  // +10 per academic/general upload, +15 per research paper, +15 per verified item, +2 per download, +3 per like
  const leaders = useMemo(() => {
    const map = {};
    const ensure = (id, name, dept = '') => {
      const k = id || name;
      if (!map[k]) {
        map[k] = { id: id || '', name: name || 'Student', department: dept, uploads: 0, papers: 0, verified: 0, downloads: 0, likes: 0, score: 0 };
      }
      return map[k];
    };

    academic.forEach((r) => {
      if (!r.uploadedBy || r.status === 'removed' || r.type === 'Request / Query') return;
      const entry = ensure(r.ownerId, r.uploadedBy, r.department);
      entry.uploads += 1;
      if (r.isVerified) entry.verified += 1;
      entry.downloads += Number(r.downloadCount || 0);
      entry.likes += Number(r.likeCount || 0);
      entry.score += 10 + (r.isVerified ? 15 : 0) + Number(r.downloadCount || 0) * 2 + Number(r.likeCount || 0) * 3;
    });

    general.forEach((g) => {
      if (!g.uploadedBy || g.status === 'removed') return;
      const entry = ensure(g.ownerId, g.uploadedBy, g.topicName);
      entry.uploads += 1;
      if (g.isVerified) entry.verified += 1;
      entry.downloads += Number(g.downloadCount || 0);
      entry.likes += Number(g.likeCount || 0);
      entry.score += 10 + (g.isVerified ? 15 : 0) + Number(g.downloadCount || 0) * 2 + Number(g.likeCount || 0) * 3;
    });

    papers.forEach((p) => {
      if (!p.uploadedBy || p.status === 'removed') return;
      const entry = ensure(p.ownerId, p.uploadedBy, p.researchField);
      entry.papers += 1;
      if (p.verificationStatus === 'Admin Verified') entry.verified += 1;
      entry.downloads += Number(p.downloadCount || 0);
      entry.likes += Number(p.likeCount || 0);
      entry.score += 15 + (p.verificationStatus === 'Admin Verified' ? 15 : 0) + Number(p.downloadCount || 0) * 2 + Number(p.likeCount || 0) * 3;
    });

    queries.forEach((q) => {
      if (!q.askedById) return;
      const entry = ensure(q.askedById, q.askedBy, q.department);
      entry.score += q.isResolved ? 5 : 2;
    });

    return Object.values(map).sort((a, b) => b.score - a.score);
  }, [academic, general, papers, queries]);

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <span className="section-eyebrow">URH COMMUNITY RECOGNITION</span>
        <h1>🏆 Contributor Leaderboard</h1>
        <p>
          Points formula: +10 per upload, +15 per research paper, +15 per Admin-verified item, +3 per like, +2 per download.
        </p>
      </div>

      {leaders.length === 0 ? (
        <div className="modern-empty"><p>No contributors ranked yet.</p></div>
      ) : (
        <div className="leaderboard-table-card">
          <table className="modern-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Contributor</th>
                <th>Uploads</th>
                <th>Research Papers</th>
                <th>Verified</th>
                <th>Likes</th>
                <th>Downloads</th>
                <th>Impact Score</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((l, idx) => (
                <tr key={l.name + idx}>
                  <td><span className="rank-badge">#{idx + 1}</span></td>
                  <td>{l.id ? <Link to={`/profile/${l.id}`}><strong>{l.name}</strong></Link> : <strong>{l.name}</strong>}</td>
                  <td>{l.uploads}</td>
                  <td>{l.papers}</td>
                  <td>{l.verified}</td>
                  <td>{l.likes}</td>
                  <td>{l.downloads}</td>
                  <td><strong>{l.score}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Leaderboard;
