import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { uploadGardenerApplication } from '../../middlewares/upload.middleware.js';
import { AuthController } from './auth.controller.js';

const router = express.Router();

// Public authentication endpoints
router.post('/register', AuthController.register);
router.post(
  '/gardener-apply',
  uploadGardenerApplication,
  AuthController.applyAsGardener
);
router.post('/login', AuthController.login);

// Protected account endpoints
router.get('/me', protect, AuthController.getMe);
router.put('/profile', protect, AuthController.updateProfile);

export const authRoutes = router;
