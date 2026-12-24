import type { NextFunction, Request, Response } from 'express';
import { ProductService } from './product.service.js';

const getCatalogProducts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ProductService.getCatalogProducts({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category:
        typeof req.query.category === 'string' ? req.query.category : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : 'newest',
    });

    res.status(200).json({
      success: true,
      count: result.products.length,
      products: result.products,
      categories: result.categories,
    });
  } catch (error) {
    next(error);
  }
};

const getCatalogProductById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await ProductService.getCatalogProductById(req.params.id);
    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

const getGardenerProducts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const products = await ProductService.getGardenerProducts(req.user!._id, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category:
        typeof req.query.category === 'string' ? req.query.category : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });

    res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await ProductService.getGardenerProductById(
      req.params.id,
      req.user!._id
    );
    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ProductService.createProduct(
      req.user!._id,
      req.body || {},
      req.file
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully with processed 100x100 thumbnail',
      product: result.product,
      imageMetadata: result.imageMetadata,
    });
  } catch (error) {
    next(error);
  }
};

const updateProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await ProductService.updateProduct(
      req.params.id,
      req.user!._id,
      req.body || {},
      req.file
    );

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      product: result.product,
      imageMetadata: result.imageMetadata,
    });
  } catch (error) {
    next(error);
  }
};

const deleteProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await ProductService.deleteProduct(req.params.id, req.user!._id);
    res.status(200).json({
      success: true,
      message: 'Product and associated thumbnail deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

const updateProductStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const product = await ProductService.updateProductStatus(
      req.params.id,
      req.user!._id,
      req.body?.status
    );
    res.status(200).json({
      success: true,
      message: `Product status changed to ${product.status}`,
      product,
    });
  } catch (error) {
    next(error);
  }
};

export const ProductController = {
  getCatalogProducts,
  getCatalogProductById,
  getGardenerProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  updateProductStatus,
};
