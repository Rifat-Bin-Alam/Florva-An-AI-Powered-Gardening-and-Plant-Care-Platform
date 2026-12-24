import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/environment.js';
import { User } from '../modules/user/user.model.js';

interface JwtPayload {
  id: string;
  role: string;
  name: string;
  email: string;
}

/**
 * Verify the Bearer JWT token and attach the active user document to `req.user`.
 */
export const protect = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: 'Not authorized: No authentication token provided',
    });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Not authorized: User account no longer exists',
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        error:
          'Account suspended: Please contact Florva platform administration',
      });
      return;
    }

    req.user = user;
    next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid token';
    console.error('JWT verification error:', message);
    res.status(401).json({
      success: false,
      error: 'Not authorized: Invalid or expired session token',
    });
  }
};
