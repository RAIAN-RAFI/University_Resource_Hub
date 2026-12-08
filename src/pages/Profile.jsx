import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { collection, doc, getDoc, onSnapshot, orderBy, query, setDoc, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { validateImageFile } from '../utils/fileValidation';
import { normalizeRole, ROLE_META } from '../utils/roles';
import ResourceCard from '../components/ResourceCard';
import BookmarkModal from '../components/BookmarkModal';

const CLOUD_NAME = 'bsgod5be';
const UPLOAD_PRESET = 'resource_hub_uploads';

function Profile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user, facultiesList } = useAuth();

  const targetUserId = userId || user?.uid;
  const isOwnProfile = Boolean(user && targetUserId === user.uid);

  const [profileData, setProfileData] = useState(null);
  const [bio, setBio] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [faculty, setFaculty] = useState('');
  const [department, setDepartment] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [contributions, setContributions] = useState([]);
  const [bookmarkTarget, setBookmarkTarget] = useState(null);

  useEffect(() => {
    if (!userId && !user) navigate('/login');
  }, [userId, user, navigate]);

  useEffect(() => {
    if (!targetUserId) return;
    getDoc(doc(db, 'users', targetUserId))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setProfileData(data);
          setBio(data.bio || '');
          setLinkedin(data.linkedin || '');
          setFaculty(data.faculty || '');
          setDepartment(data.department || '');
          setPhotoURL(data.photoURL || '');
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setLoading(false));
  }, [targetUserId]);

  useEffect(() => {
    if (!targetUserId) return;
    const q = query(collection(db, 'resources'), where('ownerId', '==', targetUserId), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setContributions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    return () => unsub();
  }, [targetUserId]);

  const facObj = facultiesList.find((f) => f.name === faculty);
  const deptList = facObj?.departments || [];

  const handlePhotoChange = async (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const check = await validateImageFile(selected);
    if (!check.valid) {
      setMessage(check.message);
      e.target.value = '';
      return;
    }
    setMessage('');
    setPhotoFile(selected);
  };

  const uploadPhoto = (file) =>
    new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('upload_preset', UPLOAD_PRESET);
      fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/auto/upload`, { method: 'POST', body: fd })
        .then((r) => r.json())
        .then((d) => (d.secure_url ? resolve(d.secure_url) : reject(new Error('Photo upload failed'))))
        .catch(reject);
    });

  const handleSave = async (e) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage('');
    try {
      let newPhotoURL = photoURL;
      if (photoFile) {
        setUploadingPhoto(true);
        newPhotoURL = await uploadPhoto(photoFile);
        setUploadingPhoto(false);
      }
      await setDoc(
        doc(db, 'users', user.uid),
        {
          bio,
          linkedin,
          faculty,
          department,
          photoURL: newPhotoURL,
          username: user.displayName || profileData?.username || '',
          email: user.email,
        },
        { merge: true }
      );
      setPhotoURL(newPhotoURL);
      setPhotoFile(null);
      setMessage('Profile updated!');
    } catch (err) {
      setMessage('Error: ' + err.message);
    } finally {
      setSaving(false);
      setUploadingPhoto(false);
    }
  };

  if (loading) return <div className="page-shell"><div className="modern-loading"><div className="loading-spinner"></div><p>Loading profile...</p></div></div>;
  if (notFound) return <div className="page-shell"><div className="modern-empty"><h2>Profile not found</h2><button type="button" className="btn-primary" onClick={() => navigate('/')}>Back Home</button></div></div>;

  const profileRole = normalizeRole(profileData?.role);

  return (
    <div className="page-shell">
      <div className="page-hero-card">
        <div className="profile-header-flex">
          <img src={photoURL || 'https://placehold.co/120x120?text=URH'} alt="Profile" className="profile-avatar-lg" />
          <div>
            <div className="resource-badge-group">
              <span className={`role-pill-mini ${ROLE_META[profileRole]?.badgeClass}`}>{ROLE_META[profileRole]?.label}</span>
              {profileData?.accountStatus === 'suspended' && <span className="status-badge status-rejected">Suspended</span>}
            </div>
            <h1>{profileData?.username || 'Student'}</h1>
            {isOwnProfile && <p className="muted-text">{profileData?.email}</p>}
            {(profileData?.faculty || profileData?.department) && (
              <p className="muted-text">{profileData.faculty} {profileData.department ? `· ${profileData.department}` : ''}</p>
            )}
            {!isOwnProfile && profileData?.bio && <p style={{ marginTop: '8px' }}>{profileData.bio}</p>}
            {!isOwnProfile && profileData?.linkedin && (
              <a href={profileData.linkedin} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">🔗 LinkedIn / Portfolio ↗</a>
            )}
          </div>
        </div>
      </div>

      {isOwnProfile && (
        <form onSubmit={handleSave} className="upload-form-card" style={{ marginBottom: '28px' }}>
          <h3>Edit Profile</h3>
          <div className="form-grid-2">
            <label>Profile Picture <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={handlePhotoChange} /></label>
            <label>LinkedIn / Portfolio <input type="url" value={linkedin} onChange={(e) => setLinkedin(e.target.value)} placeholder="https://linkedin.com/in/..." /></label>
            <label>
              Faculty
              <select value={faculty} onChange={(e) => { setFaculty(e.target.value); setDepartment(''); }}>
                <option value="">Select Faculty</option>
                {facultiesList.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}
              </select>
            </label>
            <label>
              Department
              <select value={department} onChange={(e) => setDepartment(e.target.value)} disabled={!faculty}>
                <option value="">{faculty ? 'Select Department' : 'Select Faculty First'}</option>
                {deptList.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </select>
            </label>
          </div>
          <label>Bio <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="About your academic interests..." /></label>
          <button type="submit" className="btn-primary" disabled={saving || uploadingPhoto}>
            {uploadingPhoto ? 'Uploading...' : saving ? 'Saving...' : 'Save Profile'}
          </button>
          {message && <p className={`alert-inline ${message.startsWith('Error') ? 'alert-error' : 'alert-success'}`}>{message}</p>}
        </form>
      )}

      <h2>Academic Contributions ({contributions.length})</h2>
      {contributions.length === 0 ? (
        <div className="modern-empty"><p>No uploads yet.</p></div>
      ) : (
        <div className="modern-resource-grid">
          {contributions.map((res) => (
            <ResourceCard key={res.id} resource={res} onBookmarkClick={setBookmarkTarget} />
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

export default Profile;
