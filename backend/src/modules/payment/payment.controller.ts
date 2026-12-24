import type { NextFunction, Request, Response } from 'express';
import { PaymentService } from './payment.service.js';

const getConfig = (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    config: PaymentService.getPublicConfig(),
  });
};

const createOrderCheckoutSession = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await PaymentService.createOrderCheckoutSession(
      req.params.orderId,
      req.user!._id
    );
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const createBookingCheckoutSession = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await PaymentService.createBookingCheckoutSession(
      req.params.bookingId,
      req.user!._id
    );
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const verifySession = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const sessionId =
      typeof req.body?.sessionId === 'string'
        ? req.body.sessionId
        : typeof req.query?.session_id === 'string'
          ? req.query.session_id
          : '';
    const result = await PaymentService.verifyCheckoutSession(
      sessionId,
      req.user!._id
    );
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const cancelSession = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await PaymentService.handleCancelledCheckout(req.user!._id, {
      targetType: req.body?.targetType,
      targetId: req.body?.targetId,
    });
    res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

const webhookHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const signature = req.headers['stripe-signature'];
    const sigStr = Array.isArray(signature) ? signature[0] : signature;
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body || {}));

    const result = await PaymentService.handleStripeWebhook(rawBody, sigStr);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const PaymentController = {
  getConfig,
  createOrderCheckoutSession,
  createBookingCheckoutSession,
  verifySession,
  cancelSession,
  webhookHandler,
};
