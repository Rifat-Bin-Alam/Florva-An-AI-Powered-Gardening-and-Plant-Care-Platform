import type { NextFunction, Request, Response } from 'express';
import { AnalyticsService } from './analytics.service.js';
import { DashboardService } from './dashboard.service.js';

const getCustomerDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const overview = await DashboardService.getCustomerDashboard(req.user!);
    res.status(200).json({
      success: true,
      role: 'customer',
      overview,
    });
  } catch (error) {
    next(error);
  }
};

const getGardenerDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const overview = await DashboardService.getGardenerDashboard(req.user!);
    res.status(200).json({
      success: true,
      role: 'gardener',
      overview,
    });
  } catch (error) {
    next(error);
  }
};

const getAdminDashboard = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const overview = await DashboardService.getAdminDashboard();
    res.status(200).json({
      success: true,
      role: 'admin',
      overview,
    });
  } catch (error) {
    next(error);
  }
};

const getCustomerAnalytics = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const analytics = await AnalyticsService.getCustomerAnalytics(req.user!._id);
    res.status(200).json({ success: true, analytics });
  } catch (error) {
    next(error);
  }
};

const getGardenerAnalytics = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await AnalyticsService.getGardenerAnalytics(req.user!._id, {
      period: typeof req.query.period === 'string' ? req.query.period : undefined,
      range: typeof req.query.range === 'string' ? req.query.range : '30d',
      groupBy: typeof req.query.groupBy === 'string' ? req.query.groupBy : 'daily',
      startDate:
        typeof req.query.startDate === 'string'
          ? req.query.startDate
          : undefined,
      endDate:
        typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
    });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

const getAdminAnalytics = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await AnalyticsService.getAdminAnalytics({
      range: typeof req.query.range === 'string' ? req.query.range : '30d',
      groupBy: typeof req.query.groupBy === 'string' ? req.query.groupBy : 'daily',
    });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

export const AnalyticsController = {
  getCustomerDashboard,
  getGardenerDashboard,
  getAdminDashboard,
  getCustomerAnalytics,
  getGardenerAnalytics,
  getAdminAnalytics,
};
