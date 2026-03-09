// ── PROTECTED ROUTE COMPONENT ───────────────────────────────────────────────
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '../../hooks/useAuth.js';
import { ROUTE_PERMISSIONS } from '../../auth/authConfig.js';

// ── PROTECTED ROUTE COMPONENT ───────────────────────────────────────────────
export const ProtectedRoute = ({ 
  children, 
  permissions, 
  roles, 
  requireAll = false,
  redirectTo = '/login',
  fallback = null 
}) => {
  const router = useRouter();
  const { 
    isAuthenticated, 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions, 
    hasRole, 
    hasAnyRole,
    loading 
  } = useAuth();

  useEffect(() => {
    if (loading) return;

    // Check authentication first
    if (!isAuthenticated) {
      router.push(redirectTo);
      return;
    }

    // Check permissions if specified
    if (permissions) {
      let hasRequiredPermission = false;

      if (Array.isArray(permissions)) {
        if (requireAll) {
          hasRequiredPermission = hasAllPermissions(permissions);
        } else {
          hasRequiredPermission = hasAnyPermission(permissions);
        }
      } else {
        hasRequiredPermission = hasPermission(permissions);
      }

      if (!hasRequiredPermission) {
        router.push('/unauthorized');
        return;
      }
    }

    // Check roles if specified
    if (roles) {
      const hasRequiredRole = Array.isArray(roles) 
        ? hasAnyRole(roles)
        : hasRole(roles);

      if (!hasRequiredRole) {
        router.push('/unauthorized');
        return;
      }
    }
  }, [
    isAuthenticated,
    permissions,
    roles,
    requireAll,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasRole,
    hasAnyRole,
    loading,
    router,
    redirectTo
  ]);

  // Show loading state
  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'var(--ivory)'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: 40,
            height: 40,
            border: '3px solid var(--gold)',
            borderTop: '3px solid var(--forest)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }} />
          <p style={{ color: 'var(--muted)', fontFamily: 'var(--sans)' }}>
            Verifying access...
          </p>
        </div>
      </div>
    );
  }

  // Show fallback if provided and user is not authorized
  if (!isAuthenticated || 
      (permissions && !hasPermission(permissions)) ||
      (roles && !hasRole(roles))) {
    return fallback || null;
  }

  // Render children if authorized
  return children;
};

// ── ROUTE-SPECIFIC PROTECTED COMPONENTS ─────────────────────────────────────
export const AdminRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    roles={['admin', 'super_admin']} 
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const ManagerRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    roles={['manager', 'admin', 'super_admin']} 
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const EmployeeRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    roles={['employee', 'manager', 'admin', 'super_admin']} 
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const CustomerRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    roles={['customer']} 
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

// Permission-based route components
export const UserManagementRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    permissions={['user:list', 'user:create']} 
    requireAll={false}
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const AccountManagementRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    permissions={['account:list', 'account:create']} 
    requireAll={false}
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const TransactionRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    permissions={['transaction:list', 'transaction:create']} 
    requireAll={false}
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const LoanRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    permissions={['loan:list', 'loan:create']} 
    requireAll={false}
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const ReportRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    permissions={['report:view']} 
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

export const SystemRoute = ({ children, ...props }) => (
  <ProtectedRoute 
    permissions={['system:config', 'system:logs']} 
    requireAll={false}
    redirectTo="/login"
    {...props}
  >
    {children}
  </ProtectedRoute>
);

// ── DYNAMIC ROUTE PROTECTION ─────────────────────────────────────────────────
export const DynamicProtectedRoute = ({ 
  path, 
  children, 
  ...props 
}) => {
  const requiredPermissions = ROUTE_PERMISSIONS[path];
  
  return (
    <ProtectedRoute 
      permissions={requiredPermissions}
      {...props}
    >
      {children}
    </ProtectedRoute>
  );
};

// ── CONDITIONAL RENDERING HOOK ───────────────────────────────────────────────
export const useConditionalRender = (permissions, roles, options = {}) => {
  const { 
    isAuthenticated, 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions, 
    hasRole, 
    hasAnyRole 
  } = useAuth();

  const canRender = () => {
    if (!isAuthenticated) return false;

    // Check permissions
    if (permissions) {
      if (Array.isArray(permissions)) {
        if (options.requireAll) {
          if (!hasAllPermissions(permissions)) return false;
        } else {
          if (!hasAnyPermission(permissions)) return false;
        }
      } else {
        if (!hasPermission(permissions)) return false;
      }
    }

    // Check roles
    if (roles) {
      const hasRequiredRole = Array.isArray(roles) 
        ? hasAnyRole(roles)
        : hasRole(roles);
      
      if (!hasRequiredRole) return false;
    }

    return true;
  };

  return {
    canRender: canRender(),
    isAuthenticated,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    hasRole,
    hasAnyRole
  };
};

// ── PERMISSION GATE COMPONENT ───────────────────────────────────────────────
export const PermissionGate = ({ 
  permissions, 
  roles, 
  requireAll = false,
  children,
  fallback = null 
}) => {
  const { canRender } = useConditionalRender(permissions, roles, { requireAll });

  if (!canRender) {
    return fallback;
  }

  return children;
};

// ── ROLE GATE COMPONENT ─────────────────────────────────────────────────────
export const RoleGate = ({ 
  roles, 
  children, 
  fallback = null 
}) => {
  const { hasAnyRole } = useAuth();

  const hasRequiredRole = Array.isArray(roles) 
    ? hasAnyRole(roles)
    : hasAnyRole([roles]);

  if (!hasRequiredRole) {
    return fallback;
  }

  return children;
};

// ── SELF OR ADMIN GATE COMPONENT ─────────────────────────────────────────────
export const SelfOrAdminGate = ({ 
  userId, 
  children, 
  fallback = null 
}) => {
  const { user, isAdmin, hasPermission } = useAuth();

  const canAccess = () => {
    // User can access their own resources
    if (user?.id === userId) return true;
    
    // Admin can access all resources
    if (isAdmin) return true;
    
    // Users with user:read_all permission can access all resources
    if (hasPermission('user:read_all')) return true;
    
    return false;
  };

  if (!canAccess()) {
    return fallback;
  }

  return children;
};

// ── CLIENT-SIDE ROUTE GUARD HOOK ─────────────────────────────────────────────
export const useRouteGuard = (requiredPermissions, options = {}) => {
  const router = useRouter();
  const { 
    isAuthenticated, 
    hasPermission, 
    hasAnyPermission, 
    hasAllPermissions,
    loading 
  } = useAuth();

  useEffect(() => {
    if (loading) return;

    // Check authentication
    if (!isAuthenticated) {
      router.push(options.redirectTo || '/login');
      return;
    }

    // Check permissions
    if (requiredPermissions) {
      let hasRequiredPermission = false;

      if (Array.isArray(requiredPermissions)) {
        if (options.requireAll) {
          hasRequiredPermission = hasAllPermissions(requiredPermissions);
        } else {
          hasRequiredPermission = hasAnyPermission(requiredPermissions);
        }
      } else {
        hasRequiredPermission = hasPermission(requiredPermissions);
      }

      if (!hasRequiredPermission) {
        router.push('/unauthorized');
        return;
      }
    }
  }, [
    isAuthenticated,
    requiredPermissions,
    options.requireAll,
    options.redirectTo,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    loading,
    router
  ]);

  return {
    isAuthorized: isAuthenticated && (
      !requiredPermissions || 
      (Array.isArray(requiredPermissions) 
        ? options.requireAll 
          ? hasAllPermissions(requiredPermissions)
          : hasAnyPermission(requiredPermissions)
        : hasPermission(requiredPermissions)
      )
    ),
    loading
  };
};

export default ProtectedRoute;
