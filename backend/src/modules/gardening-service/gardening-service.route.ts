import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { upload } from '../../middlewares/upload.middleware.js';
import { GardeningServiceController } from './gardening-service.controller.js';

const router = express.Router();

// Public service catalog routes
router.get('/catalog', GardeningServiceController.getServiceCatalog);
router.get('/catalog/:id', GardeningServiceController.getServiceCatalogById);

// Gardener-only service management routes
router.use(protect);
router.use(authorize('gardener'));

router
  .route('/')
  .get(GardeningServiceController.getGardenerServices)
  .post(upload.single('image'), GardeningServiceController.createService);

router
  .route('/:id')
  .get(GardeningServiceController.getServiceById)
  .put(upload.single('image'), GardeningServiceController.updateService)
  .delete(GardeningServiceController.deleteService);

router.patch(
  '/:id/availability',
  GardeningServiceController.updateServiceAvailability
);

export const gardeningServiceRoutes = router;
