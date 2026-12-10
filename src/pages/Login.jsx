import { useState } from 'react';
import { auth, db } from '../firebase';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { ROLES } from '../utils/roles';

const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,20}$/;

function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [fullName, setFullName] = useState('');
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
        const cleanUsername = username.trim();
        const cleanFullName = fullName.trim();

        if (!USERNAME_PATTERN.test(cleanUsername)) {
          setError('Username must be 3–20 characters and can only contain letters, numbers, "_" and ".".');
          return;
        }

        // Make sure nobody else already uses this username (case-insensitive).
        const taken = await getDocs(
          query(collection(db, 'users'), where('usernameLower', '==', cleanUsername.toLowerCase()), limit(1))
        );
        if (!taken.empty) {
          setError('That username is already taken. Please choose another one.');
          return;
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(userCredential.user, { displayName: cleanUsername });

        // SECURITY RULE: New registrations ALWAYS receive the 'student' role.
        await setDoc(doc(db, 'users', userCredential.user.uid), {
          username: cleanUsername,
          usernameLower: cleanUsername.toLowerCase(),
          fullName: cleanFullName,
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
          : 'Sign in to access academic resources, research papers, and Q&A.'}
      </p>

      <form onSubmit={handleSubmit}>
        {isSignUp && (
          <>
            <input type="text" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            <input
              type="text"
              placeholder="Username (e.g. rafi_01)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              minLength={3}
              maxLength={20}
              pattern="[a-zA-Z0-9_.]{3,20}"
              title="3–20 characters: letters, numbers, underscore or dot"
              autoComplete="username"
              required
            />
          </>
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
