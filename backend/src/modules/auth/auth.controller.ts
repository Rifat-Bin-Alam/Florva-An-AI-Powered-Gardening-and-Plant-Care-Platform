import type { NextFunction, Request, Response } from 'express';
import { UserService } from '../user/user.service.js';
import { AuthService } from './auth.service.js';

const register = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await AuthService.registerCustomer(req.body || {});
    res.status(201).json({
      success: true,
      message: 'Account registered successfully',
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    next(error);
  }
};

const applyAsGardener = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const files = req.files as
      | {
          verificationDocument?: Express.Multer.File[];
          shopLogo?: Express.Multer.File[];
        }
      | undefined;

    const application = await AuthService.applyAsGardener(
      req.body || {},
      files
    );

    res.status(201).json({
      success: true,
      message:
        'Your gardener shop application has been submitted and is awaiting administrator review.',
      application,
    });
  } catch (error) {
    next(error);
  }
};

const login = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await AuthService.loginUser(req.body || {});
    res.status(200).json({
      success: true,
      message: 'Login successful',
      token: result.token,
      user: result.user,
    });
  } catch (error) {
    next(error);
  }
};

const getMe = async (req: Request, res: Response): Promise<void> => {
  res.status(200).json({
    success: true,
    user: UserService.formatUserResponse(req.user!),
  });
};

const updateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await AuthService.updateUserProfile(
      req.user!._id,
      req.body || {}
    );
    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const AuthController = {
  register,
  applyAsGardener,
  login,
  getMe,
  updateProfile,
};
