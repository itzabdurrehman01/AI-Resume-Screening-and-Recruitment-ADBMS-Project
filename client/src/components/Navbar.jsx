import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import Logo from './Logo';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/');
    setMenuOpen(false);
  };

  const initials = (user?.fullName || user?.email || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <nav className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="navbar-brand">
          <Logo size={32} />
        </Link>

        <div className={`nav-links ${menuOpen ? 'open' : ''}`}>
          <NavLink to="/jobs" className="nav-link" onClick={() => setMenuOpen(false)}>Jobs</NavLink>
          {user?.role === 'candidate' && (
            <NavLink to="/candidate" className="nav-link" onClick={() => setMenuOpen(false)}>Dashboard</NavLink>
          )}
          {(user?.role === 'hr' || user?.role === 'admin') && (
            <NavLink to="/hr" className="nav-link" onClick={() => setMenuOpen(false)}>HR Dashboard</NavLink>
          )}
          {!user && (
            <>
              <NavLink to="/login" className="nav-link" onClick={() => setMenuOpen(false)}>Login</NavLink>
              <Link to="/register" className="btn btn-primary" style={{ textDecoration: 'none', marginLeft: '0.5rem' }} onClick={() => setMenuOpen(false)}>
                Get Started
              </Link>
            </>
          )}
        </div>

        {user ? (
          <div className="nav-user">
            <div className="nav-avatar" title={user.fullName}>{initials}</div>
            <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem', display: 'none' }} className="nav-name-show">
              {user.fullName}
            </span>
            <motion.button
              className="btn btn-outline"
              onClick={handleLogout}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              Logout
            </motion.button>
          </div>
        ) : (
          <button className="btn btn-ghost" onClick={() => setMenuOpen(!menuOpen)} style={{ display: 'none' }} aria-label="Menu">
            ☰
          </button>
        )}
      </div>
    </nav>
  );
}
