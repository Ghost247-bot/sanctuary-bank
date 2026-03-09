// ── AUTHENTICATION MIDDLEWARE ───────────────────────────────────────────────
import { authService } from './authService.js';
import { ROUTE_PERMISSIONS, PERMISSIONS } from './authConfig.js';

// ── AUTHENTICATION MIDDLEWARE ───────────────────────────────────────────────
export const withAuth = (handler) => {
  return async (req, res) => {
    try {
      // Check for access token
      const token = req.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return res.status(401).json({ 
          error: 'Authentication required',
          message: 'No access token provided'
        });
      }

      // Verify token
      const tokenData = verifyToken(token);
      
      if (!tokenData.valid) {
        return res.status(401).json({ 
          error: 'Invalid token',
          message: 'Access token is invalid or expired'
        });
      }

      // Attach user data to request
      req.user = tokenData.payload;
      
      // Continue to the actual handler
      return await handler(req, res);
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(500).json({ 
        error: 'Authentication error',
        message: 'An error occurred during authentication'
      });
    }
  };
};

// ── ROLE-BASED ACCESS CONTROL MIDDLEWARE ─────────────────────────────────────
export const withRBAC = (requiredPermissions, options = {}) => {
  return (handler) => {
    return async (req, res) => {
      try {
        // First check authentication
        const authMiddleware = withAuth(handler);
        
        // Check if user has required permissions
        const userPermissions = req.user.permissions || [];
        
        if (Array.isArray(requiredPermissions)) {
          // Check if user has ANY of the required permissions
          const hasPermission = options.requireAll 
            ? requiredPermissions.every(permission => userPermissions.includes(permission))
            : requiredPermissions.some(permission => userPermissions.includes(permission));
            
          if (!hasPermission) {
            return res.status(403).json({ 
              error: 'Insufficient permissions',
              message: 'You do not have the required permissions to access this resource',
              required: requiredPermissions,
              userPermissions
            });
          }
        } else {
          // Single permission check
          if (!userPermissions.includes(requiredPermissions)) {
            return res.status(403).json({ 
              error: 'Insufficient permissions',
              message: 'You do not have the required permission to access this resource',
              required: requiredPermissions,
              userPermissions
            });
          }
        }

        // Check role-based access if specified
        if (options.requiredRoles) {
          const userRole = req.user.role;
          const hasRole = Array.isArray(options.requiredRoles)
            ? options.requiredRoles.includes(userRole)
            : userRole === options.requiredRoles;
            
          if (!hasRole) {
            return res.status(403).json({ 
              error: 'Insufficient role',
              message: 'Your role does not have access to this resource',
              required: options.requiredRoles,
              userRole
            });
          }
        }

        // Check ownership if required
        if (options.checkOwnership && req.params.id) {
          if (req.user.id !== req.params.id && !userPermissions.includes(PERMISSIONS.USER_READ_ALL)) {
            return res.status(403).json({ 
              error: 'Access denied',
              message: 'You can only access your own resources'
            });
          }
        }

        // Continue to the actual handler
        return await handler(req, res);
      } catch (error) {
        console.error('RBAC middleware error:', error);
        return res.status(500).json({ 
          error: 'Authorization error',
          message: 'An error occurred during authorization'
        });
      }
    };
  };
};

// ── ROUTE PROTECTION MIDDLEWARE ─────────────────────────────────────────────
export const protectRoute = (route, options = {}) => {
  const requiredPermissions = ROUTE_PERMISSIONS[route] || [];
  
  return withRBAC(requiredPermissions, options);
};

// ── ADMIN ONLY MIDDLEWARE ───────────────────────────────────────────────────
export const adminOnly = (handler) => {
  return withRBAC(null, { requiredRoles: ['admin', 'super_admin'] })(handler);
};

// ── SELF OR ADMIN MIDDLEWARE ───────────────────────────────────────────────
export const selfOrAdmin = (handler) => {
  return withRBAC(null, { 
    checkOwnership: true,
    requiredRoles: ['admin', 'super_admin']
  })(handler);
};

// ── API RATE LIMITING MIDDLEWARE ─────────────────────────────────────────────
export const rateLimit = (options = {}) => {
  const {
    windowMs = 15 * 60 * 1000, // 15 minutes
    max = 100, // limit each IP to 100 requests per windowMs
    message = 'Too many requests from this IP, please try again later.'
  } = options;

  const requests = new Map();

  return (handler) => {
    return async (req, res) => {
      const clientId = req.ip || req.connection.remoteAddress;
      const now = Date.now();
      const windowStart = now - windowMs;

      // Clean up old entries
      for (const [ip, timestamps] of requests.entries()) {
        const validTimestamps = timestamps.filter(timestamp => timestamp > windowStart);
        if (validTimestamps.length === 0) {
          requests.delete(ip);
        } else {
          requests.set(ip, validTimestamps);
        }
      }

      // Check current IP
      const clientRequests = requests.get(clientId) || [];
      const recentRequests = clientRequests.filter(timestamp => timestamp > windowStart);

      if (recentRequests.length >= max) {
        return res.status(429).json({
          error: 'Rate limit exceeded',
          message,
          retryAfter: Math.ceil(windowMs / 1000)
        });
      }

      // Add current request
      recentRequests.push(now);
      requests.set(clientId, recentRequests);

      // Continue to handler
      return await handler(req, res);
    };
  };
};

// ── CORS MIDDLEWARE ───────────────────────────────────────────────────────
export const cors = (options = {}) => {
  const {
    origin = '*',
    methods = ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders = ['Content-Type', 'Authorization'],
    credentials = true
  } = options;

  return (handler) => {
    return async (req, res) => {
      // Set CORS headers
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', methods.join(', '));
      res.setHeader('Access-Control-Allow-Headers', allowedHeaders.join(', '));
      res.setHeader('Access-Control-Allow-Credentials', credentials);

      // Handle preflight requests
      if (req.method === 'OPTIONS') {
        return res.status(200).end();
      }

      // Continue to handler
      return await handler(req, res);
    };
  };
};

// ── SECURITY HEADERS MIDDLEWARE ─────────────────────────────────────────────
export const securityHeaders = (handler) => {
  return async (req, res) => {
    // Set security headers
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    // Continue to handler
    return await handler(req, res);
  };
};

// ── REQUEST LOGGING MIDDLEWARE ─────────────────────────────────────────────
export const requestLogger = (handler) => {
  return async (req, res) => {
    const start = Date.now();
    const { method, url, ip } = req;
    const userAgent = req.headers['user-agent'];

    console.log(`${method} ${url} - ${ip} - ${userAgent}`);

    try {
      const result = await handler(req, res);
      const duration = Date.now() - start;
      console.log(`${method} ${url} - ${res.statusCode} - ${duration}ms`);
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      console.error(`${method} ${url} - ERROR - ${duration}ms - ${error.message}`);
      throw error;
    }
  };
};

// ── COMBINED MIDDLEWARE ─────────────────────────────────────────────────────
export const withSecurity = (handler, options = {}) => {
  const {
    requireAuth = true,
    permissions = null,
    roles = null,
    rateLimit: enableRateLimit = false,
    cors: enableCors = true,
    logging = true
  } = options;

  let middlewareChain = handler;

  // Apply security headers first
  middlewareChain = securityHeaders(middlewareChain);

  // Apply CORS if enabled
  if (enableCors) {
    middlewareChain = cors()(middlewareChain);
  }

  // Apply rate limiting if enabled
  if (enableRateLimit) {
    middlewareChain = rateLimit()(middlewareChain);
  }

  // Apply request logging if enabled
  if (logging) {
    middlewareChain = requestLogger(middlewareChain);
  }

  // Apply authentication if required
  if (requireAuth) {
    middlewareChain = withAuth(middlewareChain);

    // Apply RBAC if permissions or roles are specified
    if (permissions || roles) {
      middlewareChain = withRBAC(permissions, { requiredRoles: roles })(middlewareChain);
    }
  }

  return middlewareChain;
};

// ── CLIENT-SIDE ROUTE PROTECTION (FOR NEXT.JS) ───────────────────────────────
export const protectClientRoute = (requiredPermissions, options = {}) => {
  return (WrappedComponent) => {
    return function ProtectedRoute(props) {
      // This would be used in Next.js pages/components
      // Check authentication and permissions on client side
      const hasPermission = authService.hasPermission(requiredPermissions);
      
      if (!hasPermission) {
        // Redirect to login or unauthorized page
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        return null;
      }

      return <WrappedComponent {...props} />;
    };
  };
};

// ── SERVER-SIDE ROUTE PROTECTION (FOR NEXT.JS API ROUTES) ─────────────────────
export const protectAPIRoute = (requiredPermissions, options = {}) => {
  return (handler) => {
    return withSecurity(handler, {
      requireAuth: true,
      permissions: requiredPermissions,
      ...options
    });
  };
};
