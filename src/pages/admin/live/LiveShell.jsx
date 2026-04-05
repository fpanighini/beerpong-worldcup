import { NavLink, Outlet } from 'react-router-dom';

const TABS = [
  { path: 'matches', label: 'Matches' },
  { path: 'tv', label: 'TV' },
  { path: 'progress', label: 'Progress' },
  { path: 'players', label: 'Players' },
  { path: 'errors', label: 'Errors' },
];

export default function LiveShell() {
  return (
    <div>
      <nav className="admin-nav" style={{ marginBottom: 16 }}>
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={`/admin/live/${tab.path}`}
            className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
          >
            {tab.label}
          </NavLink>
        ))}
        <NavLink to="/admin/setup" className="admin-nav-link" style={{ marginLeft: 'auto', fontSize: 11 }}>
          Setup
        </NavLink>
      </nav>
      <div className="admin-content">
        <Outlet />
      </div>
    </div>
  );
}
