import type { NextFunction, Request, Response } from 'express';
import { GardenerService } from './gardener.service.js';

const getGardenerApplications = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const applications = await GardenerService.getGardenerApplications({
      status: typeof req.query.status === 'string' ? req.query.status : 'all',
    });

    res.status(200).json({
      success: true,
      count: applications.length,
      applications,
    });
  } catch (error) {
    next(error);
  }
};

const getApplicationVerificationPdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { fullPath, safeDownloadName } =
      await GardenerService.getVerificationDocumentFile(req.params.id);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${safeDownloadName}"`
    );
    res.sendFile(fullPath);
  } catch (error) {
    next(error);
  }
};

const reviewGardenerApplication = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const application = await GardenerService.reviewGardenerApplication(
      req.params.id,
      req.user!._id.toString(),
      req.body || {}
    );

    res.status(200).json({
      success: true,
      message: `Gardener application has been ${application.gardenerStatus}.`,
      application,
    });
  } catch (error) {
    next(error);
  }
};

export const GardenerController = {
  getGardenerApplications,
  getApplicationVerificationPdf,
  reviewGardenerApplication,
};
