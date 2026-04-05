import { NavLink, Outlet } from 'react-router-dom';

export default function AdminPanel() {
  return (
    <div className="page-admin">
      <h2 className="page-title">ADMIN PANEL</h2>
      <nav className="admin-nav">
        <NavLink to="/admin/players" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
          Players
        </NavLink>
        <NavLink to="/admin/tournament" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
          Tournament
        </NavLink>
        <NavLink to="/admin/matches" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
          Matches
        </NavLink>
        <NavLink to="/admin/betting" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
          Betting
        </NavLink>
        <NavLink to="/admin/errors" className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
          Errors
        </NavLink>
      </nav>
      <div className="admin-content">
        <Outlet />
      </div>
    </div>
  );
}
