import type { NextFunction, Request, Response } from 'express';
import { PlantService } from './plant.service.js';

const getMyPlants = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const plants = await PlantService.getMyPlants(req.user!._id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      locationType:
        typeof req.query.locationType === 'string'
          ? req.query.locationType
          : undefined,
    });

    res.status(200).json({
      success: true,
      count: plants.length,
      plants,
    });
  } catch (error) {
    next(error);
  }
};

const getAllPlantsAdmin = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const plants = await PlantService.getAllPlantsAdmin();
    res.status(200).json({
      success: true,
      count: plants.length,
      plants,
    });
  } catch (error) {
    next(error);
  }
};

const getPlantById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const plant = await PlantService.getOwnedPlantById(
      req.params.id,
      req.user!._id
    );
    res.status(200).json({ success: true, plant });
  } catch (error) {
    next(error);
  }
};

const createPlant = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const plant = await PlantService.createPlant(
      req.user!._id,
      req.body || {},
      req.file
    );
    res.status(201).json({
      success: true,
      message: 'Personal plant added to your collection.',
      plant,
    });
  } catch (error) {
    next(error);
  }
};

const updatePlant = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const plant = await PlantService.updatePlant(
      req.params.id,
      req.user!._id,
      req.body || {},
      req.file
    );
    res.status(200).json({
      success: true,
      message: 'Plant record updated successfully.',
      plant,
    });
  } catch (error) {
    next(error);
  }
};

const markPlantWatered = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const plant = await PlantService.markPlantWatered(
      req.params.id,
      req.user!._id,
      req.body?.wateredAt
    );
    res.status(200).json({
      success: true,
      message: `Watering recorded for ${plant.name}.`,
      plant,
    });
  } catch (error) {
    next(error);
  }
};

const deletePlant = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await PlantService.deletePlant(req.params.id, req.user!._id);
    res.status(200).json({
      success: true,
      message: 'Plant record deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const PlantController = {
  getMyPlants,
  getAllPlantsAdmin,
  getPlantById,
  createPlant,
  updatePlant,
  markPlantWatered,
  deletePlant,
};
