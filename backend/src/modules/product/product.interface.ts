import type { Document, Types } from 'mongoose';

export type ProductCategory =
  | 'Indoor Plants'
  | 'Flowering Plants'
  | 'Succulents & Cacti'
  | 'Pots & Planters'
  | 'Fertilizers & Soil'
  | 'Gardening Tools'
  | 'Other';

export type ProductStatus = 'in_stock' | 'out_of_stock' | 'discontinued';

export const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'Indoor Plants',
  'Flowering Plants',
  'Succulents & Cacti',
  'Pots & Planters',
  'Fertilizers & Soil',
  'Gardening Tools',
  'Other',
];

export interface IProduct {
  name: string;
  description: string;
  category: ProductCategory;
  price: number;
  stock: number;
  image: string;
  status: ProductStatus;
  inStock: boolean;
  gardener: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IProductDocument extends IProduct, Document {
  _id: Types.ObjectId;
}

export interface ProductCatalogQuery {
  search?: string;
  category?: string;
  sort?: string;
}

export interface GardenerProductQuery {
  search?: string;
  category?: string;
  status?: string;
}

export interface ProductWritePayload {
  name?: string;
  description?: string;
  category?: string;
  price?: string | number;
  stock?: string | number;
  status?: string;
}
