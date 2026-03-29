import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

const publicLinks = [
  { to: '/', label: 'Home' },
  { to: '/players', label: 'Players' },
  { to: '/teams', label: 'Teams' },
  { to: '/bracket', label: 'Bracket' },
  { to: '/matches', label: 'Matches' },
  { to: '/stats', label: 'Stats' },
  { to: '/gallery', label: 'Gallery' },
];

export default function Navbar({ onLoginClick, onAdminClick }) {
  const { role, user, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleMenu = () => setMenuOpen(!menuOpen);
  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <button className="navbar-toggle" onClick={toggleMenu} aria-label="Toggle menu">
          <span className={`hamburger ${menuOpen ? 'open' : ''}`} />
        </button>

        <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
          {publicLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={closeMenu}
              end={link.to === '/'}
            >
              {link.label}
            </NavLink>
          ))}
          <NavLink to="/betting" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>
            Betting
          </NavLink>
          {role !== 'spectator' && (
            <NavLink to="/me" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={closeMenu}>
              My Page
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link nav-link-admin ${isActive ? 'active' : ''}`} onClick={closeMenu}>
              Admin
            </NavLink>
          )}
        </div>

        <div className="navbar-auth">
          {role === 'spectator' ? (
            <>
              <button className="btn btn-small btn-primary" onClick={onLoginClick}>Login</button>
              <button className="btn btn-small btn-secondary" onClick={onAdminClick}>Admin</button>
            </>
          ) : (
            <div className="navbar-user">
              <span className="navbar-username">
                {user?.nickname || user?.name || 'Admin'}
                {isAdmin && <span className="admin-badge">ADMIN</span>}
              </span>
              <button className="btn btn-small btn-secondary" onClick={logout}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
