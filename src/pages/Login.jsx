import { useState } from 'react';
import { auth, db } from '../firebase';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { ROLES } from '../utils/roles';

function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: username.trim() });

        // SECURITY RULE: New registrations ALWAYS receive the 'student' role.
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          username: username.trim(),
          email: email.trim(),
          bio: '',
          linkedin: '',
          faculty: '',
          department: '',
          role: ROLES.STUDENT,
          accountStatus: 'active',
          createdAt: serverTimestamp(),
        });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await sendPasswordResetEmail(auth, email);
      setMessage('Password reset email sent! Check your inbox.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (isResetMode) {
    return (
      <div className="auth-page">
        <span className="section-eyebrow">UNIVERSITY RESOURCE HUB · URH</span>
        <h1>Reset Password</h1>
        <form onSubmit={handlePasswordReset}>
          <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <button type="submit">Send Reset Email</button>
        </form>
        {message && <p className="alert-inline alert-success">{message}</p>}
        {error && <p className="alert-inline alert-error">{error}</p>}
        <p style={{ marginTop: '15px' }}>
          <button type="button" onClick={() => { setIsResetMode(false); setError(''); setMessage(''); }}>Back to Sign In</button>
        </p>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <span className="section-eyebrow">UNIVERSITY RESOURCE HUB · URH</span>
      <h1>{isSignUp ? 'Create Student Account' : 'Sign In to URH'}</h1>
      <p className="muted-text" style={{ marginTop: '-10px', marginBottom: '20px' }}>
        {isSignUp
          ? 'All new registrations start with the Student role.'
          : 'Sign in to access academic resources, research papers, routines, and Q&A.'}
      </p>

      <form onSubmit={handleSubmit}>
        {isSignUp && (
          <input type="text" placeholder="Full Name / Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
        )}
        <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button type="submit" disabled={submitting}>
          {submitting ? 'Please wait...' : isSignUp ? 'Create Student Account' : 'Sign In'}
        </button>
      </form>

      {error && <p className="alert-inline alert-error" style={{ marginTop: '12px' }}>{error}</p>}

      {!isSignUp && (
        <p style={{ marginTop: '12px' }}>
          <button type="button" onClick={() => { setIsResetMode(true); setError(''); setMessage(''); }}>Forgot password?</button>
        </p>
      )}

      <p style={{ marginTop: '12px' }}>
        {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
        <button type="button" onClick={() => { setIsSignUp(!isSignUp); setError(''); }}>
          {isSignUp ? 'Sign In' : 'Sign Up'}
        </button>
      </p>
    </div>
  );
}

export default Login;
