import type { NextFunction, Request, Response } from 'express';
import { OrderService } from './order.service.js';

const createOrder = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await OrderService.createOrder(req.user!._id, req.body || {});
    res.status(201).json({
      success: true,
      message: 'Order placed successfully and inventory updated.',
      order,
    });
  } catch (error) {
    next(error);
  }
};

const getMyOrders = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const orders = await OrderService.getCustomerOrders(req.user!._id);
    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

const getAllOrders = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const orders = await OrderService.getPlatformOrShopOrders(
      req.user!,
      typeof req.query.status === 'string' ? req.query.status : undefined
    );
    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    next(error);
  }
};

const getOrderById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await OrderService.getOrderById(req.params.id, req.user!);
    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    next(error);
  }
};

const cancelOrder = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await OrderService.cancelOrder(req.params.id, req.user!, {
      reason: req.body?.reason,
      customReason: req.body?.customReason,
    });
    res.status(200).json({
      success: true,
      message: 'Order cancelled and product stock restored.',
      order,
    });
  } catch (error) {
    next(error);
  }
};

const refundOrder = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await OrderService.refundOrder(req.params.id, req.user!);
    res.status(200).json({
      success: true,
      message: result.shouldRestoreStock
        ? 'Order refunded and product stock restored.'
        : 'Order refunded (stock had already been restored).',
      order: result.order,
    });
  } catch (error) {
    next(error);
  }
};

const updateOrderStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const order = await OrderService.updateOrderStatus(
      req.params.id,
      req.user!,
      req.body?.status
    );
    res.status(200).json({
      success: true,
      message: `Order status updated to ${order.orderStatus}`,
      order,
    });
  } catch (error) {
    next(error);
  }
};

export const OrderController = {
  createOrder,
  getMyOrders,
  getAllOrders,
  getOrderById,
  cancelOrder,
  refundOrder,
  updateOrderStatus,
};
