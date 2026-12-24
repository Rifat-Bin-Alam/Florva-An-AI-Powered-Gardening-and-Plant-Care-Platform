import express from 'express';
import { protect } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/role.middleware.js';
import { InvoiceController } from './invoice.controller.js';

const router = express.Router();

router.use(protect);

// Role-specific invoice lists
router.get('/my', authorize('customer'), InvoiceController.getMyInvoices);
router.get(
  '/gardener',
  authorize('gardener'),
  InvoiceController.getGardenerInvoices
);
router.get('/admin', authorize('admin'), InvoiceController.getAdminInvoices);

// Lookup by linked Order or Booking (ownership verified inside service)
router.get(
  '/by-order/:orderId',
  authorize('customer', 'gardener', 'admin'),
  InvoiceController.getInvoiceByOrder
);
router.get(
  '/by-booking/:bookingId',
  authorize('customer', 'gardener', 'admin'),
  InvoiceController.getInvoiceByBooking
);

// PDF download & single invoice view
router.get(
  '/:id/pdf',
  authorize('customer', 'gardener', 'admin'),
  InvoiceController.downloadInvoicePdf
);
router.get(
  '/:id',
  authorize('customer', 'gardener', 'admin'),
  InvoiceController.getInvoiceById
);

export const invoiceRoutes = router;
