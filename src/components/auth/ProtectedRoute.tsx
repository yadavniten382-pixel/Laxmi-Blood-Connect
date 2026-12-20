import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';

export function ProtectedRoute({
  requireAdmin = false,
  redirectTo,
}: {
  requireAdmin?: boolean;
  redirectTo?: string;
}) {
  const { user, loading, isAdmin } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-[#D62828] border-t-transparent animate-spin" />
      </div>
    );
  }

  const targetRedirect = redirectTo || (requireAdmin ? '/lbc/developer/login' : '/login');

  if (!user) {
    return <Navigate to={targetRedirect} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/lbc/developer/login" replace />;
  }

  return <Outlet />;
}
