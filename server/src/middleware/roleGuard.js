import { ApiError } from "../utils/apiError.js";

/**
 * Role-Based Access Control (RBAC) Middleware Factory
 */
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized("Authentication required prior to authorization.", "UNAUTHORIZED"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Access forbidden: User role '${req.user.role}' lacks the required permissions.`,
          "INSUFFICIENT_PERMISSIONS"
        )
      );
    }

    next();
  };
}

export const requireAdmin = authorizeRoles("ADMIN");
export const requireStudent = authorizeRoles("STUDENT", "ADMIN");
