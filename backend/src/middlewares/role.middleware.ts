import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../modules/user/user.interface.js';

/**
 * Restrict endpoint access to the specified user roles.
 * Also prevents pending or rejected gardener applicants from accessing shop routes.
 */
export const authorize = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: `Access denied: Role '${
          req.user ? req.user.role : 'guest'
        }' is not authorized to access this resource`,
      });
      return;
    }

    if (
      req.user.role === 'gardener' &&
      (req.user.gardenerStatus === 'pending' ||
        req.user.gardenerStatus === 'rejected')
    ) {
      res.status(403).json({
        success: false,
        error: 'Gardener account is not approved for shop access.',
      });
      return;
    }

    next();
  };
};
