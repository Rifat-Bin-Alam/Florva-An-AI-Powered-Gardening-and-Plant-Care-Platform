import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { upload } from '../../middlewares/upload.middleware.js';
import { ProductController } from './product.controller.js';

const router = express.Router();

// Public storefront routes (in-stock products only)
router.get('/catalog', ProductController.getCatalogProducts);
router.get('/catalog/:id', ProductController.getCatalogProductById);

// Gardener-only inventory management routes (strict ownership checked in service)
router.use(protect);
router.use(authorize('gardener'));

router
  .route('/')
  .get(ProductController.getGardenerProducts)
  .post(upload.single('image'), ProductController.createProduct);

router
  .route('/:id')
  .get(ProductController.getProductById)
  .put(upload.single('image'), ProductController.updateProduct)
  .delete(ProductController.deleteProduct);

router.patch('/:id/status', ProductController.updateProductStatus);

export const productRoutes = router;
