import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/src/context/AuthContext';
import { AccessBlockedPage } from '@/src/components/common/AccessBlockedPage';
import { verifyServerAdminAccess } from '@/src/services/api';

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
  const location = useLocation();
  const needsServerCheck = requireAdmin || requireSuperAdmin;

  const [serverState, setServerState] = useState<{
    checkedPath: string | null;
    allowed: boolean;
    reason?: string;
    error?: string;
  }>({ checkedPath: null, allowed: false });

  useEffect(() => {
    if (!needsServerCheck || loading || !user) return;
    let active = true;
    setServerState({ checkedPath: null, allowed: false });
    verifyServerAdminAccess(location.pathname).then((result) => {
      if (!active) return;
      setServerState({
        checkedPath: location.pathname,
        allowed: result.allowed,
        reason: result.reason,
        error: result.error,
      });
    });
    return () => {
      active = false;
    };
  }, [needsServerCheck, loading, user, location.pathname]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-[#D62828] border-t-transparent animate-spin" />
      </div>
    );
  }

  const targetRedirect =
    redirectTo || (needsServerCheck ? '/admin/login' : '/login');

  if (!user) {
    return <Navigate to={targetRedirect} replace />;
  }

  if (needsServerCheck) {
    if (serverState.checkedPath !== location.pathname) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="h-8 w-8 rounded-full border-2 border-[#D62828] border-t-transparent animate-spin" />
        </div>
      );
    }

    if (!serverState.allowed) {
      if (serverState.reason === 'unauthenticated') {
        return <Navigate to="/admin/login" replace />;
      }
      const isSuperBlock = serverState.reason === 'super_admin_only' || (requireSuperAdmin && !isSuperAdmin);
      return (
        <AccessBlockedPage
          title={
            serverState.reason === 'blocked_url'
              ? 'Admin Route Blocked'
              : isSuperBlock
                ? 'Super Admin Access Required'
                : 'Administrator Access Required'
          }
          message={
            serverState.error ||
            (isSuperBlock
              ? 'Your Admin account has limited access. This /admin section is restricted to Super Admins only.'
              : 'Your account does not have permission to open /admin.')
          }
          backTo={isAdmin ? '/admin' : '/'}
          backLabel={isAdmin ? 'Back to Admin Dashboard' : 'Return to Public Portal'}
        />
      );
    }
  }

  if (requireSuperAdmin && !isSuperAdmin) {
    return (
      <AccessBlockedPage
        title="Super Admin Access Required"
        message="Your Admin account has limited access. This /admin section is restricted to Super Admins only."
        backTo={isAdmin ? '/admin' : '/'}
        backLabel={isAdmin ? 'Back to Admin Dashboard' : 'Return to Public Portal'}
      />
    );
  }

  if (requireAdmin && !isAdmin) {
    return (
      <AccessBlockedPage
        title="Administrator Access Required"
        message="Your account does not have permission to open /admin."
        backTo="/"
        backLabel="Return to Public Portal"
      />
    );
  }

  return <Outlet />;
}
