import { Outlet, useLocation, Navigate } from 'react-router-dom';
import { useFirebaseValue } from '../../hooks/useFirebase';

export default function AdminPanel() {
  const location = useLocation();
  const { value: config } = useFirebaseValue('config');

  // If at exactly /admin, redirect based on phase
  if (location.pathname === '/admin' || location.pathname === '/admin/') {
    const phase = config?.phase || 'setup';
    if (phase === 'setup') {
      return <Navigate to="/admin/setup/format" replace />;
    }
    return <Navigate to="/admin/live/matches" replace />;
  }

  return (
    <div className="page-admin">
      <h2 className="page-title">ADMIN PANEL</h2>
      <Outlet />
    </div>
  );
}
