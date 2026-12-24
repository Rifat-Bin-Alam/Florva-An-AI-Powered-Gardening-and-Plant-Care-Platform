import type { NextFunction, Request, Response } from 'express';
import { GardeningServiceManager } from './gardening-service.service.js';

const getServiceCatalog = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await GardeningServiceManager.getServiceCatalog({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category:
        typeof req.query.category === 'string' ? req.query.category : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : 'newest',
    });

    res.status(200).json({
      success: true,
      count: result.services.length,
      services: result.services,
      categories: result.categories,
    });
  } catch (error) {
    next(error);
  }
};

const getServiceCatalogById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const service = await GardeningServiceManager.getServiceCatalogById(
      req.params.id
    );
    res.status(200).json({ success: true, service });
  } catch (error) {
    next(error);
  }
};

const getGardenerServices = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const services = await GardeningServiceManager.getGardenerServices(
      req.user!._id,
      {
        search:
          typeof req.query.search === 'string' ? req.query.search : undefined,
        category:
          typeof req.query.category === 'string'
            ? req.query.category
            : undefined,
        availability:
          typeof req.query.availability === 'string'
            ? req.query.availability
            : undefined,
      }
    );

    res.status(200).json({
      success: true,
      count: services.length,
      services,
    });
  } catch (error) {
    next(error);
  }
};

const getServiceById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const service = await GardeningServiceManager.getOwnedServiceById(
      req.params.id,
      req.user!._id
    );
    res.status(200).json({ success: true, service });
  } catch (error) {
    next(error);
  }
};

const createService = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const service = await GardeningServiceManager.createService(
      req.user!._id,
      req.body || {},
      req.file
    );

    res.status(201).json({
      success: true,
      message: 'Gardening service created successfully',
      service,
    });
  } catch (error) {
    next(error);
  }
};

const updateService = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const service = await GardeningServiceManager.updateService(
      req.params.id,
      req.user!._id,
      req.body || {},
      req.file
    );

    res.status(200).json({
      success: true,
      message: 'Gardening service updated successfully',
      service,
    });
  } catch (error) {
    next(error);
  }
};

const updateServiceAvailability = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const service = await GardeningServiceManager.toggleAvailability(
      req.params.id,
      req.user!._id,
      req.body?.isAvailable
    );

    res.status(200).json({
      success: true,
      message: `Service marked as ${
        service.isAvailable ? 'available' : 'unavailable'
      }`,
      service,
    });
  } catch (error) {
    next(error);
  }
};

const deleteService = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await GardeningServiceManager.deleteService(req.params.id, req.user!._id);
    res.status(200).json({
      success: true,
      message: 'Gardening service deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const GardeningServiceController = {
  getServiceCatalog,
  getServiceCatalogById,
  getGardenerServices,
  getServiceById,
  createService,
  updateService,
  updateServiceAvailability,
  deleteService,
};
