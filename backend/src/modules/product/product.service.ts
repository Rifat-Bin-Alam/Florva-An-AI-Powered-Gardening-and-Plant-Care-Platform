import mongoose, { type SortOrder, type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import {
  deleteProductImage,
  processAndSaveProductImage,
} from '../../middlewares/upload.middleware.js';
import { Review } from '../review/review.model.js';
import { Product } from './product.model.js';
import {
  PRODUCT_CATEGORIES,
  type GardenerProductQuery,
  type ProductCatalogQuery,
  type ProductCategory,
  type ProductStatus,
  type ProductWritePayload,
} from './product.interface.js';

const ALLOWED_SORTS: Record<string, Record<string, SortOrder>> = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name_asc: { name: 1 },
};

const getCatalogProducts = async (queryParams: ProductCatalogQuery) => {
  const { search, category, sort = 'newest' } = queryParams;

  if (
    category &&
    category !== 'All' &&
    !PRODUCT_CATEGORIES.includes(category as ProductCategory)
  ) {
    throw new AppError('Invalid product category filter', 400);
  }

  if (!ALLOWED_SORTS[sort]) {
    throw new AppError('Invalid sort option', 400);
  }

  // Public catalog exposes only active, in-stock products with stock > 0
  const baseFilter = {
    status: 'in_stock',
    stock: { $gt: 0 },
    inStock: true,
  };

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

  const [products, categoryCounts] = await Promise.all([
    Product.find(filter)
      .select(
        'name description category price stock image status inStock gardener createdAt updatedAt'
      )
      .populate('gardener', 'name specialty')
      .sort(ALLOWED_SORTS[sort])
      .lean(),
    Product.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const productIds = products.map((p) => p._id);
  const ratingStats = productIds.length
    ? await Review.aggregate([
        {
          $match: {
            product: { $in: productIds },
            isHidden: { $ne: true },
          },
        },
        {
          $group: {
            _id: '$product',
            averageRating: { $avg: '$rating' },
            totalReviews: { $sum: 1 },
          },
        },
      ])
    : [];

  const ratingMap = new Map<
    string,
    { averageRating: number; totalReviews: number }
  >(
    ratingStats.map((r) => [
      r._id.toString(),
      {
        averageRating: Math.round(r.averageRating * 10) / 10,
        totalReviews: r.totalReviews,
      },
    ])
  );

  const enrichedProducts = products.map((p) => {
    const rating = ratingMap.get(p._id.toString()) || {
      averageRating: 0,
      totalReviews: 0,
    };
    return {
      ...p,
      averageRating: rating.averageRating,
      totalReviews: rating.totalReviews,
    };
  });

  return {
    products: enrichedProducts,
    categories: categoryCounts.map((c) => ({ name: c._id, count: c.count })),
  };
};

const getCatalogProductById = async (id: string) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product ID format', 400);
  }

  const product = await Product.findById(id)
    .select(
      'name description category price stock image status inStock gardener createdAt updatedAt'
    )
    .populate('gardener', 'name specialty');

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  if (!product.inStock || product.stock <= 0 || product.status !== 'in_stock') {
    throw new AppError(
      'This product is currently out of stock or unavailable.',
      404,
      { unavailable: true }
    );
  }

  return product;
};

const getGardenerProducts = async (
  gardenerId: Types.ObjectId,
  queryParams: GardenerProductQuery
) => {
  const { search, category, status } = queryParams;
  const filter: Record<string, unknown> = { gardener: gardenerId };

  if (search && search.trim()) {
    const safeRegex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: safeRegex }, { description: safeRegex }];
  }

  if (category && category !== 'All') {
    filter.category = category;
  }

  if (status && status !== 'All') {
    filter.status = status;
  }

  return Product.find(filter).sort({ createdAt: -1 });
};

const getGardenerProductById = async (
  id: string,
  gardenerId: Types.ObjectId
) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product ID format', 400);
  }

  const product = await Product.findById(id);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  if (product.gardener.toString() !== gardenerId.toString()) {
    throw new AppError('Access denied: You do not own this product', 403);
  }

  return product;
};

const createProduct = async (
  gardenerId: Types.ObjectId,
  payload: ProductWritePayload,
  file?: Express.Multer.File
) => {
  const { name, description, category, price, stock, status } = payload;

  if (!name || !name.trim()) {
    throw new AppError('Product name is required', 400);
  }
  if (!description || !description.trim()) {
    throw new AppError('Product description is required', 400);
  }
  if (!category) {
    throw new AppError('Product category is required', 400);
  }
  const numericPrice = Number(price);
  if (
    price === undefined ||
    price === null ||
    Number.isNaN(numericPrice) ||
    numericPrice < 0
  ) {
    throw new AppError('Valid positive price is required', 400);
  }
  const numericStock = Number(stock);
  if (
    stock === undefined ||
    stock === null ||
    Number.isNaN(numericStock) ||
    numericStock < 0
  ) {
    throw new AppError('Valid positive stock count is required', 400);
  }

  if (!file) {
    throw new AppError(
      'Please upload a primary product image (JPG, PNG, or WebP)',
      400
    );
  }

  let imageResult;
  try {
    imageResult = await processAndSaveProductImage(file.buffer);
  } catch (imgErr) {
    const msg = imgErr instanceof Error ? imgErr.message : 'Invalid image file';
    throw new AppError(msg, 400);
  }

  try {
    const product = await Product.create({
      name: name.trim(),
      description: description.trim(),
      category: category.trim() as ProductCategory,
      price: numericPrice,
      stock: numericStock,
      image: imageResult.relativePath,
      status: (status ||
        (numericStock > 0 ? 'in_stock' : 'out_of_stock')) as ProductStatus,
      gardener: gardenerId,
    });

    return {
      product,
      imageMetadata: {
        dimensions: '100x100',
        sizeBytes: imageResult.sizeBytes,
      },
    };
  } catch (dbErr) {
    deleteProductImage(imageResult.relativePath);
    throw dbErr;
  }
};

const updateProduct = async (
  id: string,
  gardenerId: Types.ObjectId,
  payload: ProductWritePayload,
  file?: Express.Multer.File
) => {
  const product = await getGardenerProductById(id, gardenerId);
  const { name, description, category, price, stock, status } = payload;

  if (name) product.name = name.trim();
  if (description) product.description = description.trim();
  if (category) product.category = category.trim() as ProductCategory;
  if (price !== undefined && !Number.isNaN(Number(price))) {
    if (Number(price) < 0) {
      throw new AppError('Price cannot be negative', 400);
    }
    product.price = Number(price);
  }
  if (stock !== undefined && !Number.isNaN(Number(stock))) {
    if (Number(stock) < 0) {
      throw new AppError('Stock cannot be negative', 400);
    }
    product.stock = Number(stock);
  }
  if (status) {
    product.status = status as ProductStatus;
  }

  const oldImagePath = product.image;
  let newImageResult = null;

  if (file) {
    try {
      newImageResult = await processAndSaveProductImage(file.buffer);
      product.image = newImageResult.relativePath;
    } catch (imgErr) {
      const msg =
        imgErr instanceof Error ? imgErr.message : 'Invalid image file';
      throw new AppError(msg, 400);
    }
  }

  try {
    await product.save();
    if (newImageResult && oldImagePath) {
      deleteProductImage(oldImagePath);
    }
  } catch (saveErr) {
    if (newImageResult) {
      deleteProductImage(newImageResult.relativePath);
    }
    throw saveErr;
  }

  return {
    product,
    imageMetadata: newImageResult
      ? {
          dimensions: '100x100',
          sizeBytes: newImageResult.sizeBytes,
        }
      : undefined,
  };
};

const deleteProduct = async (
  id: string,
  gardenerId: Types.ObjectId
): Promise<void> => {
  const product = await getGardenerProductById(id, gardenerId);
  deleteProductImage(product.image);
  await Product.findByIdAndDelete(product._id);
};

const updateProductStatus = async (
  id: string,
  gardenerId: Types.ObjectId,
  status?: string
) => {
  if (!status || !['in_stock', 'out_of_stock', 'discontinued'].includes(status)) {
    throw new AppError('Invalid status value', 400);
  }

  const product = await getGardenerProductById(id, gardenerId);
  product.status = status as ProductStatus;
  await product.save();
  return product;
};

export const ProductService = {
  getCatalogProducts,
  getCatalogProductById,
  getGardenerProducts,
  getGardenerProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  updateProductStatus,
};
