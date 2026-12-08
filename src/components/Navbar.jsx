import { useState } from 'react';
import { signOut } from 'firebase/auth';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { auth } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { IconBell, IconBookmark, IconShieldCheck } from './Icons';

function Navbar() {
  const { user, userProfile, isAdmin, isSuspended, unreadNotifications } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setMenuOpen(false);
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const name = userProfile?.username || user?.displayName || user?.email || '';
  const linkClass = ({ isActive }) => 'nav-link' + (isActive ? ' active' : '');
  const isAcademicActive =
    location.pathname.startsWith('/faculties') ||
    location.pathname.startsWith('/departments') ||
    location.pathname.startsWith('/resource/');

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand" aria-label="University Resource Hub Home" onClick={() => setMenuOpen(false)}>
            <span className="urh-logo-ring" aria-hidden="true">
              <span className="urh-logo-dot"></span>
            </span>
            <span className="brand-text">
              UNIVERSITY RESOURCE HUB
              <small className="brand-sub">URH · ACADEMIC PLATFORM</small>
            </span>
          </Link>

          <button
            type="button"
            className="nav-mobile-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? '✕' : '☰'}
          </button>

          <nav className={`nav-links ${menuOpen ? 'open' : ''}`} aria-label="Main navigation" onClick={() => setMenuOpen(false)}>
            <NavLink to="/" end className={linkClass}>HOME</NavLink>
            <NavLink to="/faculties" className={() => 'nav-link' + (isAcademicActive ? ' active' : '')}>
              ACADEMIC
            </NavLink>
            <NavLink to="/general-resources" className={linkClass}>GENERAL</NavLink>
            <NavLink to="/research-papers" className={linkClass}>RESEARCH LIBRARY</NavLink>
            <NavLink to="/routines" className={linkClass}>ROUTINES</NavLink>
            <NavLink to="/announcements" className={linkClass}>NOTICES</NavLink>
            <NavLink to="/queries" className={linkClass}>Q&amp;A</NavLink>
            <NavLink to="/leaderboard" className={linkClass}>LEADERS</NavLink>

            {user && (
              <>
                <NavLink to="/upload" className="nav-link nav-cta">+ UPLOAD</NavLink>
                <NavLink to="/library" className={linkClass} title="My Bookmarks & Library">
                  <IconBookmark size={14} />
                  <span>LIBRARY</span>
                </NavLink>
                <NavLink to="/dashboard" className={linkClass}>DASHBOARD</NavLink>
              </>
            )}

            {isAdmin && (
              <NavLink to="/admin" className={({ isActive }) => 'nav-link nav-admin-link' + (isActive ? ' active' : '')}>
                <IconShieldCheck size={14} />
                <span>ADMIN</span>
              </NavLink>
            )}

            {user ? (
              <div className="nav-account-group">
                <Link to="/notifications" className="notif-bell-btn" title="Notifications" aria-label={`Notifications (${unreadNotifications} unread)`}>
                  <IconBell size={17} />
                  {unreadNotifications > 0 && (
                    <span className="notif-badge">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>
                  )}
                </Link>

                <Link to="/profile" className="user-chip" title="Your Profile">
                  <span className="user-avatar">{name.charAt(0).toUpperCase() || 'U'}</span>
                  <span className="user-chip-name">{name.split('@')[0]}</span>
                </Link>

                <button type="button" className="logout-btn" onClick={handleLogout}>
                  Log out
                </button>
              </div>
            ) : (
              <NavLink to="/login" className="nav-link nav-cta">SIGN IN</NavLink>
            )}
          </nav>
        </div>
      </header>

      {user && isSuspended && (
        <div className="suspended-banner" role="alert">
          <strong>Account {userProfile?.accountStatus === 'banned' ? 'Banned' : 'Suspended'}:</strong>{' '}
          Your account currently has restricted access and cannot upload, like, comment, reply, vote, or submit reports.
        </div>
      )}
    </>
  );
}

export default Navbar;
