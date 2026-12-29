import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { DashboardShellSkeleton } from '@/src/components/common/SkeletonLoaders';

export function ProtectedRoute({
  requireAdmin = false,
  requireSuperAdmin = false,
  redirectTo,
}: {
  requireAdmin?: boolean;
  requireSuperAdmin?: boolean;
  redirectTo?: string;
}) {
  const { user, loading, isAdmin, isSuperAdmin } = useAuth();

  if (loading) {
    return <DashboardShellSkeleton />;
  }

  const targetRedirect =
    redirectTo || (requireAdmin || requireSuperAdmin ? '/' : '/login');

  if (!user) {
    return <Navigate to={targetRedirect} replace />;
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return <Navigate to={isAdmin ? '/admin' : '/'} replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
