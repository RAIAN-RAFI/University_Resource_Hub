import { useState } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Link, useNavigate } from 'react-router-dom';
import { auth, db } from '../firebase';
import { normalizeRole, ROLES } from '../utils/roles';

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const userSnap = await getDoc(doc(db, 'users', cred.user.uid));
      const role = userSnap.exists() ? normalizeRole(userSnap.data().role) : ROLES.STUDENT;
      const status = userSnap.exists() ? userSnap.data().accountStatus : 'active';

      if (role !== ROLES.ADMIN || status === 'suspended' || status === 'banned') {
        await signOut(auth);
        setError('Access denied: This account does not have active Admin authorization.');
        return;
      }
      navigate('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <span className="section-eyebrow">UNIVERSITY RESOURCE HUB · URH</span>
      <h1>Admin Portal Sign In</h1>
      <p className="muted-text" style={{ marginTop: '-10px', marginBottom: '20px' }}>
        Authorized platform administrator login. Student accounts are automatically denied access.
      </p>

      <form onSubmit={handleSubmit}>
        <input type="email" placeholder="Admin email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit" disabled={loading}>{loading ? 'Verifying...' : 'Sign In to Admin Panel'}</button>
      </form>

      {error && <p className="alert-inline alert-error" style={{ marginTop: '12px' }}>{error}</p>}
      <p style={{ marginTop: '14px' }}>
        <Link to="/login">← Student Sign In</Link>
      </p>
    </div>
  );
}

export default AdminLogin;
