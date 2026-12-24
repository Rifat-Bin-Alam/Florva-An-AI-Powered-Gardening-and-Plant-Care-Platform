import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { upload } from '../../middlewares/upload.middleware.js';
import { PlantController } from './plant.controller.js';

const router = express.Router();

router.use(protect);

// Admin read-only view of all personal plants
router.get('/admin/all', authorize('admin'), PlantController.getAllPlantsAdmin);

// Customer-only personal plant CRUD & watering log
router.use(authorize('customer'));

router
  .route('/')
  .get(PlantController.getMyPlants)
  .post(upload.single('image'), PlantController.createPlant);

router
  .route('/:id')
  .get(PlantController.getPlantById)
  .put(upload.single('image'), PlantController.updatePlant)
  .delete(PlantController.deletePlant);

router.patch('/:id/water', PlantController.markPlantWatered);

export const plantRoutes = router;
