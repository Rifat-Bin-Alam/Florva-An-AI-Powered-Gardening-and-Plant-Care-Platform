import mongoose, { type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { GardeningService } from '../gardening-service/gardening-service.model.js';
import { InvoiceService } from '../invoice/invoice.service.js';
import type { IUserDocument } from '../user/user.interface.js';
import type {
  BookingStatus,
  CreateBookingPayload,
} from './service-booking.interface.js';
import { ServiceBooking } from './service-booking.model.js';

const ALLOWED_GARDENER_TRANSITIONS: Record<string, BookingStatus[]> = {
  pending: ['confirmed', 'rejected'],
  confirmed: ['in_progress', 'completed'],
  in_progress: ['completed'],
};

const parseValidFutureOrTodayDate = (dateInput?: string): Date => {
  if (!dateInput) {
    throw new AppError('Preferred booking date is required.', 400);
  }
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Invalid booking date format.', 400);
  }

  const selectedDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (selectedDay < todayStart) {
    throw new AppError('Preferred booking date cannot be in the past.', 400);
  }

  return selectedDay;
};

const createBooking = async (
  customerId: Types.ObjectId,
  payload: CreateBookingPayload
) => {
  const {
    serviceId,
    preferredDate,
    preferredTime,
    serviceAddress,
    notes = '',
  } = payload;

  if (!serviceId || !mongoose.Types.ObjectId.isValid(serviceId)) {
    throw new AppError('A valid gardening service ID is required.', 400);
  }

  const validatedDate = parseValidFutureOrTodayDate(preferredDate);

  if (
    !preferredTime ||
    typeof preferredTime !== 'string' ||
    !preferredTime.trim()
  ) {
    throw new AppError('Preferred booking time is required.', 400);
  }

  if (
    !serviceAddress ||
    typeof serviceAddress !== 'string' ||
    !serviceAddress.trim()
  ) {
    throw new AppError('Service address is required.', 400);
  }

  const service = await GardeningService.findById(serviceId);
  if (!service) {
    throw new AppError('Gardening service not found.', 404);
  }

  if (!service.isAvailable) {
    throw new AppError(
      'This gardening service is currently unavailable and cannot be booked.',
      400
    );
  }

  const bookingNumber = `SRV-${Date.now().toString().slice(-6)}-${Math.floor(
    1000 + Math.random() * 9000
  )}`;

  const booking = await ServiceBooking.create({
    bookingNumber,
    customer: customerId,
    gardener: service.gardener,
    service: service._id,
    serviceName: service.name,
    servicePrice: service.price,
    serviceDuration: service.estimatedDuration,
    preferredDate: validatedDate,
    preferredTime: preferredTime.trim(),
    serviceAddress: serviceAddress.trim(),
    notes: typeof notes === 'string' ? notes.trim() : '',
    status: 'pending',
    statusNote: 'Service booking request submitted.',
    statusHistory: [
      {
        status: 'pending',
        note: 'Service booking request submitted.',
        updatedBy: customerId,
        updatedByRole: 'customer',
        updatedAt: new Date(),
      },
    ],
    paymentMethod: 'Online Payment (Stripe)',
    paymentStatus: 'unpaid',
    stripeSessionId: '',
    stripePaymentIntentId: '',
    paidAt: null,
  });

  // Create persistent unique invoice immediately using verified service price
  const invoice = await InvoiceService.ensureBookingInvoice(booking._id);
  booking.invoiceId = invoice._id;
  booking.invoiceCode = invoice.invoiceCode;

  await booking.populate('service', 'name category price estimatedDuration image');
  await booking.populate(
    'gardener',
    'name email phone specialty shopInfo.shopName shopInfo.city'
  );

  return booking;
};

const getCustomerBookings = async (customerId: Types.ObjectId) => {
  return ServiceBooking.find({ customer: customerId })
    .populate(
      'service',
      'name category price estimatedDuration image isAvailable'
    )
    .populate('gardener', 'name specialty shopInfo.shopName shopInfo.city')
    .sort({ createdAt: -1 });
};

const getGardenerBookings = async (
  gardenerId: Types.ObjectId,
  status?: string
) => {
  const filter: Record<string, unknown> = { gardener: gardenerId };
  if (status && status !== 'all') {
    filter.status = status;
  }

  return ServiceBooking.find(filter)
    .populate('customer', 'name email phone')
    .populate('service', 'name category price estimatedDuration image')
    .sort({ createdAt: -1 });
};

const getAllBookings = async (status?: string) => {
  const filter: Record<string, unknown> = {};
  if (status && status !== 'all') {
    filter.status = status;
  }

  return ServiceBooking.find(filter)
    .populate('customer', 'name email phone')
    .populate('gardener', 'name email specialty shopInfo.shopName')
    .populate('service', 'name category price estimatedDuration image')
    .sort({ createdAt: -1 });
};

const getBookingById = async (id: string, user: IUserDocument) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid booking ID format.', 400);
  }

  const booking = await ServiceBooking.findById(id)
    .populate('customer', 'name email phone')
    .populate(
      'gardener',
      'name email phone specialty shopInfo.shopName shopInfo.city'
    )
    .populate(
      'service',
      'name category description price estimatedDuration image'
    );

  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  const userId = user._id.toString();
  const customerRef = booking.customer as unknown as { _id: Types.ObjectId };
  const gardenerRef = booking.gardener as unknown as { _id: Types.ObjectId };

  if (user.role === 'customer' && customerRef._id.toString() !== userId) {
    throw new AppError('Access denied to view this booking.', 403);
  }
  if (user.role === 'gardener' && gardenerRef._id.toString() !== userId) {
    throw new AppError('Access denied to view this booking.', 403);
  }

  return booking;
};

const cancelCustomerBooking = async (
  id: string,
  customerId: Types.ObjectId,
  reason?: string
) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid booking ID format.', 400);
  }

  const booking = await ServiceBooking.findById(id);
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (booking.customer.toString() !== customerId.toString()) {
    throw new AppError(
      'Access denied: you can only cancel your own booking.',
      403
    );
  }

  if (booking.status !== 'pending') {
    throw new AppError(
      `Only pending bookings can be cancelled. Current status is "${booking.status}".`,
      400
    );
  }

  const note =
    typeof reason === 'string' && reason.trim()
      ? reason.trim()
      : 'Cancelled by customer';

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  booking.statusNote = note;
  if (booking.paymentStatus !== 'paid') {
    booking.paymentStatus = 'cancelled';
  }
  booking.statusHistory.push({
    status: 'cancelled',
    note,
    updatedBy: customerId,
    updatedByRole: 'customer',
    updatedAt: new Date(),
  });

  await booking.save();
  await InvoiceService.syncBookingInvoice(booking);
  return booking;
};

const updateBookingStatus = async (
  id: string,
  gardenerId: Types.ObjectId,
  payload: { status?: string; statusNote?: string }
) => {
  const targetStatus =
    typeof payload.status === 'string'
      ? payload.status.trim().toLowerCase()
      : '';

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid booking ID format.', 400);
  }

  if (
    !['confirmed', 'in_progress', 'rejected', 'completed'].includes(targetStatus)
  ) {
    throw new AppError(
      'Invalid booking status. Allowed actions: confirmed, in_progress, rejected, completed.',
      400
    );
  }

  const booking = await ServiceBooking.findById(id);
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (booking.gardener.toString() !== gardenerId.toString()) {
    throw new AppError(
      'Access denied: you can only manage bookings for your own services.',
      403
    );
  }

  const allowedNext = ALLOWED_GARDENER_TRANSITIONS[booking.status] || [];
  if (!allowedNext.includes(targetStatus as BookingStatus)) {
    throw new AppError(
      `Cannot change booking status from "${booking.status}" to "${targetStatus}".`,
      400
    );
  }

  const note =
    typeof payload.statusNote === 'string' && payload.statusNote.trim()
      ? payload.statusNote.trim()
      : `Booking updated to ${targetStatus.replace('_', ' ')} by gardener.`;

  const now = new Date();
  booking.status = targetStatus as BookingStatus;
  booking.statusNote = note;

  if (targetStatus === 'confirmed') booking.confirmedAt = now;
  if (targetStatus === 'in_progress') booking.inProgressAt = now;
  if (targetStatus === 'rejected') booking.rejectedAt = now;
  if (targetStatus === 'completed') booking.completedAt = now;

  // IMPORTANT: Confirming or advancing a booking NEVER marks paymentStatus as paid.
  booking.statusHistory.push({
    status: targetStatus as BookingStatus,
    note,
    updatedBy: gardenerId,
    updatedByRole: 'gardener',
    updatedAt: now,
  });

  await booking.save();
  await InvoiceService.syncBookingInvoice(booking);
  return booking;
};

const addGardenerStatusNote = async (
  id: string,
  gardenerId: Types.ObjectId,
  rawNote?: string
) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid booking ID format.', 400);
  }

  const note = typeof rawNote === 'string' ? rawNote.trim() : '';
  if (note.length < 2) {
    throw new AppError('Please enter a status note of at least 2 characters.', 400);
  }

  const booking = await ServiceBooking.findById(id);
  if (!booking) {
    throw new AppError('Booking not found.', 404);
  }

  if (booking.gardener.toString() !== gardenerId.toString()) {
    throw new AppError(
      'Access denied: you can only add updates to your own service bookings.',
      403
    );
  }

  booking.statusNote = note;
  booking.statusHistory.push({
    status: booking.status,
    note,
    updatedBy: gardenerId,
    updatedByRole: 'gardener',
    updatedAt: new Date(),
  });

  await booking.save();
  return booking;
};

export const ServiceBookingManager = {
  createBooking,
  getCustomerBookings,
  getGardenerBookings,
  getAllBookings,
  getBookingById,
  cancelCustomerBooking,
  updateBookingStatus,
  addGardenerStatusNote,
};
