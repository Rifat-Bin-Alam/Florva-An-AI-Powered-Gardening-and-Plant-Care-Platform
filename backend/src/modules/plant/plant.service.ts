import mongoose, { type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import {
  deleteMediaImage,
  processAndSaveMediaImage,
} from '../../middlewares/upload.middleware.js';
import type { PlantLocationType, PlantWritePayload } from './plant.interface.js';
import { Plant } from './plant.model.js';

const computeNextWateringDate = (
  lastWateredAt: Date | null,
  wateringFrequencyDays: number
): Date | null => {
  if (!lastWateredAt || !wateringFrequencyDays || wateringFrequencyDays < 1) {
    return null;
  }
  const base = new Date(lastWateredAt);
  if (Number.isNaN(base.getTime())) return null;
  return new Date(base.getTime() + wateringFrequencyDays * 24 * 60 * 60 * 1000);
};

const getMyPlants = async (
  ownerId: Types.ObjectId,
  queryParams: { search?: string; locationType?: string }
) => {
  const { search, locationType } = queryParams;
  const filter: Record<string, unknown> = { owner: ownerId };

  if (
    locationType &&
    ['indoor', 'outdoor', 'custom'].includes(locationType)
  ) {
    filter.locationType = locationType;
  }

  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { name: safeRegex },
      { species: safeRegex },
      { locationDetail: safeRegex },
    ];
  }

  return Plant.find(filter).sort({ createdAt: -1 });
};

const getAllPlantsAdmin = async () => {
  return Plant.find({})
    .populate('owner', 'name email')
    .sort({ createdAt: -1 });
};

const getOwnedPlantById = async (id: string, ownerId: Types.ObjectId) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid plant ID format.', 400);
  }

  const plant = await Plant.findById(id);
  if (!plant) {
    throw new AppError('Plant record not found.', 404);
  }

  if (plant.owner.toString() !== ownerId.toString()) {
    throw new AppError(
      'Access denied: you cannot access another customer plant record.',
      403
    );
  }

  return plant;
};

const createPlant = async (
  ownerId: Types.ObjectId,
  payload: PlantWritePayload,
  file?: Express.Multer.File
) => {
  let savedImagePath = '';

  try {
    const {
      name,
      species = '',
      acquiredDate,
      locationType = 'indoor',
      locationDetail = '',
      wateringFrequencyDays = 7,
      lastWateredAt,
      sunlight = '',
      soil = '',
      notes = '',
    } = payload;

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new AppError('Plant name is required.', 400);
    }

    const freq = Number(wateringFrequencyDays);
    if (Number.isNaN(freq) || freq < 1 || freq > 365) {
      throw new AppError(
        'Watering frequency must be between 1 and 365 days.',
        400
      );
    }

    const validLocType: PlantLocationType = ['indoor', 'outdoor', 'custom'].includes(
      locationType
    )
      ? (locationType as PlantLocationType)
      : 'indoor';

    let parsedAcquired: Date | null = null;
    if (acquiredDate) {
      const d = new Date(acquiredDate);
      if (Number.isNaN(d.getTime())) {
        throw new AppError('Invalid acquired date.', 400);
      }
      parsedAcquired = d;
    }

    let parsedWatered: Date | null = null;
    if (lastWateredAt) {
      const w = new Date(lastWateredAt);
      if (Number.isNaN(w.getTime())) {
        throw new AppError('Invalid last watered date.', 400);
      }
      parsedWatered = w;
    }

    if (file) {
      try {
        const processed = await processAndSaveMediaImage(file.buffer, 'plants');
        savedImagePath = processed.relativePath;
      } catch (imgErr) {
        const msg =
          imgErr instanceof Error ? imgErr.message : 'Invalid image file';
        throw new AppError(msg, 400);
      }
    }

    const nextWateringDate = computeNextWateringDate(parsedWatered, freq);

    return await Plant.create({
      owner: ownerId,
      name: name.trim(),
      species: typeof species === 'string' ? species.trim() : '',
      image: savedImagePath,
      acquiredDate: parsedAcquired,
      locationType: validLocType,
      locationDetail:
        typeof locationDetail === 'string' ? locationDetail.trim() : '',
      wateringFrequencyDays: freq,
      lastWateredAt: parsedWatered,
      nextWateringDate,
      sunlight: typeof sunlight === 'string' ? sunlight.trim() : '',
      soil: typeof soil === 'string' ? soil.trim() : '',
      notes: typeof notes === 'string' ? notes.trim() : '',
    });
  } catch (error) {
    if (savedImagePath) {
      deleteMediaImage(savedImagePath, 'plants');
    }
    throw error;
  }
};

const updatePlant = async (
  id: string,
  ownerId: Types.ObjectId,
  payload: PlantWritePayload,
  file?: Express.Multer.File
) => {
  let newImagePath = '';

  try {
    const plant = await getOwnedPlantById(id, ownerId);
    const {
      name,
      species,
      acquiredDate,
      locationType,
      locationDetail,
      wateringFrequencyDays,
      lastWateredAt,
      sunlight,
      soil,
      notes,
    } = payload;

    if (name !== undefined) {
      if (!name.trim()) {
        throw new AppError('Plant name cannot be empty.', 400);
      }
      plant.name = name.trim();
    }
    if (species !== undefined) plant.species = String(species).trim();
    if (
      locationType !== undefined &&
      ['indoor', 'outdoor', 'custom'].includes(locationType)
    ) {
      plant.locationType = locationType as PlantLocationType;
    }
    if (locationDetail !== undefined) {
      plant.locationDetail = String(locationDetail).trim();
    }
    if (sunlight !== undefined) plant.sunlight = String(sunlight).trim();
    if (soil !== undefined) plant.soil = String(soil).trim();
    if (notes !== undefined) plant.notes = String(notes).trim();

    if (acquiredDate !== undefined) {
      if (!acquiredDate) {
        plant.acquiredDate = null;
      } else {
        const d = new Date(acquiredDate);
        if (Number.isNaN(d.getTime())) {
          throw new AppError('Invalid acquired date.', 400);
        }
        plant.acquiredDate = d;
      }
    }

    if (wateringFrequencyDays !== undefined) {
      const freq = Number(wateringFrequencyDays);
      if (Number.isNaN(freq) || freq < 1 || freq > 365) {
        throw new AppError(
          'Watering frequency must be between 1 and 365 days.',
          400
        );
      }
      plant.wateringFrequencyDays = freq;
    }

    if (lastWateredAt !== undefined) {
      if (!lastWateredAt) {
        plant.lastWateredAt = null;
      } else {
        const w = new Date(lastWateredAt);
        if (Number.isNaN(w.getTime())) {
          throw new AppError('Invalid last watered date.', 400);
        }
        plant.lastWateredAt = w;
      }
    }

    plant.nextWateringDate = computeNextWateringDate(
      plant.lastWateredAt,
      plant.wateringFrequencyDays
    );

    const oldImage = plant.image;
    if (file) {
      try {
        const processed = await processAndSaveMediaImage(file.buffer, 'plants');
        newImagePath = processed.relativePath;
        plant.image = newImagePath;
      } catch (imgErr) {
        const msg =
          imgErr instanceof Error ? imgErr.message : 'Invalid image file';
        throw new AppError(msg, 400);
      }
    }

    await plant.save();
    if (newImagePath && oldImage && oldImage !== newImagePath) {
      deleteMediaImage(oldImage, 'plants');
    }

    return plant;
  } catch (error) {
    if (newImagePath) {
      deleteMediaImage(newImagePath, 'plants');
    }
    throw error;
  }
};

const markPlantWatered = async (
  id: string,
  ownerId: Types.ObjectId,
  wateredAt?: string
) => {
  const plant = await getOwnedPlantById(id, ownerId);

  let wateringDate = new Date();
  if (wateredAt) {
    const parsed = new Date(wateredAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError('Invalid watering date.', 400);
    }
    wateringDate = parsed;
  }

  plant.lastWateredAt = wateringDate;
  plant.nextWateringDate = computeNextWateringDate(
    wateringDate,
    plant.wateringFrequencyDays
  );

  await plant.save();
  return plant;
};

const deletePlant = async (
  id: string,
  ownerId: Types.ObjectId
): Promise<void> => {
  const plant = await getOwnedPlantById(id, ownerId);
  const imageToDelete = plant.image;
  await plant.deleteOne();
  if (imageToDelete) {
    deleteMediaImage(imageToDelete, 'plants');
  }
};

export const PlantService = {
  getMyPlants,
  getAllPlantsAdmin,
  getOwnedPlantById,
  createPlant,
  updatePlant,
  markPlantWatered,
  deletePlant,
};
