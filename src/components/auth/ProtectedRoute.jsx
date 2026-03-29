import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export default function ProtectedRoute({ requiredRole, children }) {
  const { role, isAdmin } = useAuth();

  if (requiredRole === 'admin' && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (requiredRole === 'participant' && role === 'spectator') {
    return <Navigate to="/" replace />;
  }

  return children;
}
