import mongoose, { type SortOrder, type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import {
  deleteMediaImage,
  processAndSaveMediaImage,
} from '../../middlewares/upload.middleware.js';
import {
  SERVICE_CATEGORIES,
  type ServiceCategory,
  type ServiceWritePayload,
} from './gardening-service.interface.js';
import { GardeningService } from './gardening-service.model.js';

const ALLOWED_SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name_asc: { name: 1 },
};

const getServiceCatalog = async (queryParams: {
  search?: string;
  category?: string;
  sort?: string;
}) => {
  const { search, category, sort = 'newest' } = queryParams;

  if (
    category &&
    category !== 'All' &&
    !SERVICE_CATEGORIES.includes(category as ServiceCategory)
  ) {
    throw new AppError('Invalid service category filter', 400);
  }

  if (!ALLOWED_SORTS[sort]) {
    throw new AppError('Invalid sort option', 400);
  }

  const baseFilter = { isAvailable: true };
  const filter: Record<string, unknown> = { ...baseFilter };

  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { name: safeRegex },
      { description: safeRegex },
      { category: safeRegex },
    ];
  }

  if (category && category !== 'All') {
    filter.category = category;
  }

  const [services, categoryCounts] = await Promise.all([
    GardeningService.find(filter)
      .select(
        'name description category price estimatedDuration image isAvailable gardener createdAt updatedAt'
      )
      .populate('gardener', 'name specialty shopInfo.shopName shopInfo.city')
      .sort(ALLOWED_SORTS[sort])
      .lean(),
    GardeningService.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return {
    services,
    categories: categoryCounts.map((c) => ({ name: c._id, count: c.count })),
  };
};

const getServiceCatalogById = async (id: string) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid service ID format', 400);
  }

  const service = await GardeningService.findById(id)
    .select(
      'name description category price estimatedDuration image isAvailable gardener createdAt updatedAt'
    )
    .populate('gardener', 'name specialty shopInfo.shopName shopInfo.city')
    .lean();

  if (!service) {
    throw new AppError('Gardening service not found', 404);
  }

  if (!service.isAvailable) {
    throw new AppError(
      'This gardening service is currently unavailable for booking.',
      404,
      { unavailable: true }
    );
  }

  return service;
};

const getGardenerServices = async (
  gardenerId: Types.ObjectId,
  queryParams: { search?: string; category?: string; availability?: string }
) => {
  const { search, category, availability } = queryParams;
  const filter: Record<string, unknown> = { gardener: gardenerId };

  if (category && category !== 'All') {
    filter.category = category;
  }
  if (availability === 'available') {
    filter.isAvailable = true;
  } else if (availability === 'unavailable') {
    filter.isAvailable = false;
  }
  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: safeRegex }, { description: safeRegex }];
  }

  return GardeningService.find(filter).sort({ createdAt: -1 });
};

const getOwnedServiceById = async (id: string, gardenerId: Types.ObjectId) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid service ID format', 400);
  }

  const service = await GardeningService.findById(id);
  if (!service) {
    throw new AppError('Gardening service not found', 404);
  }

  if (service.gardener.toString() !== gardenerId.toString()) {
    throw new AppError('Access denied: you do not own this service', 403);
  }

  return service;
};

const createService = async (
  gardenerId: Types.ObjectId,
  payload: ServiceWritePayload,
  file?: Express.Multer.File
) => {
  let savedImagePath = '';

  try {
    const {
      name,
      description,
      category,
      price,
      estimatedDuration,
      isAvailable,
    } = payload;

    if (!name || !name.trim()) {
      throw new AppError('Service name is required', 400);
    }
    if (!description || !description.trim()) {
      throw new AppError('Service description is required', 400);
    }
    if (
      !category ||
      !SERVICE_CATEGORIES.includes(category as ServiceCategory)
    ) {
      throw new AppError('Please select a valid service category', 400);
    }

    const numericPrice = Number(price);
    if (
      price === undefined ||
      price === '' ||
      Number.isNaN(numericPrice) ||
      numericPrice < 0
    ) {
      throw new AppError('Service price must be a non-negative number', 400);
    }
    if (!estimatedDuration || !estimatedDuration.trim()) {
      throw new AppError('Estimated duration is required', 400);
    }

    if (file) {
      try {
        const processed = await processAndSaveMediaImage(
          file.buffer,
          'services'
        );
        savedImagePath = processed.relativePath;
      } catch (imgErr) {
        const msg =
          imgErr instanceof Error ? imgErr.message : 'Invalid image file';
        throw new AppError(msg, 400);
      }
    }

    const parsedAvailable =
      isAvailable === undefined
        ? true
        : isAvailable === true || isAvailable === 'true';

    return await GardeningService.create({
      name: name.trim(),
      description: description.trim(),
      category: category as ServiceCategory,
      price: numericPrice,
      estimatedDuration: estimatedDuration.trim(),
      image: savedImagePath,
      isAvailable: parsedAvailable,
      gardener: gardenerId,
    });
  } catch (error) {
    if (savedImagePath) {
      deleteMediaImage(savedImagePath, 'services');
    }
    throw error;
  }
};

const updateService = async (
  id: string,
  gardenerId: Types.ObjectId,
  payload: ServiceWritePayload,
  file?: Express.Multer.File
) => {
  let newImagePath = '';

  try {
    const service = await getOwnedServiceById(id, gardenerId);
    const {
      name,
      description,
      category,
      price,
      estimatedDuration,
      isAvailable,
    } = payload;

    if (name !== undefined) {
      if (!name.trim()) throw new AppError('Service name cannot be empty', 400);
      service.name = name.trim();
    }
    if (description !== undefined) {
      if (!description.trim()) {
        throw new AppError('Description cannot be empty', 400);
      }
      service.description = description.trim();
    }
    if (category !== undefined) {
      if (!SERVICE_CATEGORIES.includes(category as ServiceCategory)) {
        throw new AppError('Invalid service category', 400);
      }
      service.category = category as ServiceCategory;
    }
    if (price !== undefined) {
      const numericPrice = Number(price);
      if (Number.isNaN(numericPrice) || numericPrice < 0) {
        throw new AppError('Price must be a non-negative number', 400);
      }
      service.price = numericPrice;
    }
    if (estimatedDuration !== undefined) {
      if (!estimatedDuration.trim()) {
        throw new AppError('Estimated duration cannot be empty', 400);
      }
      service.estimatedDuration = estimatedDuration.trim();
    }
    if (isAvailable !== undefined) {
      service.isAvailable = isAvailable === true || isAvailable === 'true';
    }

    const oldImage = service.image;
    if (file) {
      try {
        const processed = await processAndSaveMediaImage(
          file.buffer,
          'services'
        );
        newImagePath = processed.relativePath;
        service.image = newImagePath;
      } catch (imgErr) {
        const msg =
          imgErr instanceof Error ? imgErr.message : 'Invalid image file';
        throw new AppError(msg, 400);
      }
    }

    await service.save();
    if (newImagePath && oldImage && oldImage !== newImagePath) {
      deleteMediaImage(oldImage, 'services');
    }

    return service;
  } catch (error) {
    if (newImagePath) {
      deleteMediaImage(newImagePath, 'services');
    }
    throw error;
  }
};

const toggleAvailability = async (
  id: string,
  gardenerId: Types.ObjectId,
  isAvailable?: boolean | string
) => {
  const service = await getOwnedServiceById(id, gardenerId);
  service.isAvailable =
    isAvailable !== undefined
      ? isAvailable === true || isAvailable === 'true'
      : !service.isAvailable;

  await service.save();
  return service;
};

const deleteService = async (
  id: string,
  gardenerId: Types.ObjectId
): Promise<void> => {
  const service = await getOwnedServiceById(id, gardenerId);
  const imageToDelete = service.image;
  await service.deleteOne();
  if (imageToDelete) {
    deleteMediaImage(imageToDelete, 'services');
  }
};

export const GardeningServiceManager = {
  getServiceCatalog,
  getServiceCatalogById,
  getGardenerServices,
  getOwnedServiceById,
  createService,
  updateService,
  toggleAvailability,
  deleteService,
};
