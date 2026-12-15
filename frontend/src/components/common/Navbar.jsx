import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import './Navbar.css';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { authUser, logoutUser } = useAppData();
  const navigate = useNavigate();

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    logoutUser();
    closeMenu();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <span className="navbar-logo" aria-hidden="true">
            UE
          </span>
          <div className="navbar-brand-text">
            <span className="navbar-title">UniEvents</span>
            <span className="navbar-subtitle">Campus Event Portal</span>
          </div>
        </Link>

        <button
          type="button"
          className="navbar-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>

        <nav className={`navbar-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
          <div className="navbar-links">
            <NavLink to="/" end className="nav-link" onClick={closeMenu}>
              Home
            </NavLink>
            <NavLink to="/events" className="nav-link" onClick={closeMenu}>
              Events
            </NavLink>
            <NavLink to="/admin" className="nav-link" onClick={closeMenu}>
              Admin
            </NavLink>
            <NavLink to="/participant" className="nav-link" onClick={closeMenu}>
              Participant
            </NavLink>
            <NavLink to="/volunteer" className="nav-link" onClick={closeMenu}>
              Volunteer
            </NavLink>
            <NavLink to="/tasks" className="nav-link" onClick={closeMenu}>
              Tasks
            </NavLink>
            <NavLink to="/feedback" className="nav-link" onClick={closeMenu}>
              Feedback
            </NavLink>
          </div>

          <div className="navbar-actions">
            {authUser ? (
              <>
                <span className="navbar-user-chip">
                  {authUser.name} ({authUser.role})
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary btn-sm" onClick={closeMenu}>
                  Login
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm" onClick={closeMenu}>
                  Register
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
