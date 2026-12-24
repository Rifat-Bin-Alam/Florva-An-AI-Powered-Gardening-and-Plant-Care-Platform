import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/environment.js';
import { AppError } from '../utils/appError.js';

interface MongoLikeError extends Error {
  code?: number | string;
  statusCode?: number;
  keyValue?: Record<string, unknown>;
  errors?: Record<string, { message: string }>;
}

/**
 * Catch requests to undefined routes and pass a 404 error to the central handler.
 */
export const notFoundHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  res.status(404);
  next(new Error(`Resource Not Found — ${req.originalUrl}`));
};

/**
 * Central Express error handler.
 * Normalizes AppError, Multer, upload validation, and Mongoose errors into consistent JSON.
 */
export const errorHandler = (
  err: MongoLikeError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message || 'Internal Server Error';
  let extras: Record<string, unknown> | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    extras = err.extras;
  } else if (err.statusCode) {
    statusCode = err.statusCode;
  }

  // Multer / file upload errors
  if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message =
        'Original upload file is too large. Maximum allowed upload file size is 5 MB. Accepted product images are resized to 100x100 px and compressed under 100 KB.';
    } else {
      message = `File upload error: ${err.message}`;
    }
  } else if (
    err.message &&
    (err.message.includes('Invalid file format') ||
      err.message.includes('Unsupported image format') ||
      err.message.includes('Corrupted or invalid image') ||
      err.message.includes('Corrupted or invalid PDF') ||
      err.message.includes('Unexpected upload field'))
  ) {
    statusCode = 400;
  }

  // Mongoose duplicate key error (e.g. duplicate email or duplicate review)
  if (err.code === 11000) {
    statusCode = 400;
    const keys = err.keyValue ? Object.keys(err.keyValue) : [];
    if (keys.includes('email')) {
      message = 'An account with that email already exists';
    } else if (keys.includes('order') && keys.includes('product')) {
      message =
        'You have already submitted a review for this delivered order item.';
    } else {
      message = `Duplicate value for ${keys.join(', ') || 'record'}`;
    }
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  }

  // Mongoose invalid ObjectId cast error
  if (err.name === 'CastError') {
    statusCode = 404;
    message = 'Resource not found';
  }

  res.status(statusCode).json({
    success: false,
    ...(extras || {}),
    error: message,
    ...(env.isProduction ? {} : { stack: err.stack }),
  });
};
