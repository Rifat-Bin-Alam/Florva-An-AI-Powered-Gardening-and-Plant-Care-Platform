import mongoose, { type Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { GardeningService } from '../gardening-service/gardening-service.model.js';
import type { IUserDocument } from '../user/user.interface.js';
import type {
  BookingStatus,
  CreateBookingPayload,
} from './service-booking.interface.js';
import { ServiceBooking } from './service-booking.model.js';

const ALLOWED_GARDENER_TRANSITIONS: Record<string, BookingStatus[]> = {
  pending: ['confirmed', 'rejected'],
  confirmed: ['completed'],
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
  });

  await booking.populate('service', 'name category price estimatedDuration image');
  await booking.populate('gardener', 'name specialty');

  return booking;
};

const getCustomerBookings = async (customerId: Types.ObjectId) => {
  return ServiceBooking.find({ customer: customerId })
    .populate(
      'service',
      'name category price estimatedDuration image isAvailable'
    )
    .populate('gardener', 'name specialty')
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
    .populate('gardener', 'name email specialty')
    .populate('service', 'name category price estimatedDuration image')
    .sort({ createdAt: -1 });
};

const getBookingById = async (id: string, user: IUserDocument) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid booking ID format.', 400);
  }

  const booking = await ServiceBooking.findById(id)
    .populate('customer', 'name email phone')
    .populate('gardener', 'name specialty')
    .populate('service', 'name category price estimatedDuration image');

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

  booking.status = 'cancelled';
  booking.cancelledAt = new Date();
  booking.statusNote =
    typeof reason === 'string' && reason.trim()
      ? reason.trim()
      : 'Cancelled by customer';

  await booking.save();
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

  if (!['confirmed', 'rejected', 'completed'].includes(targetStatus)) {
    throw new AppError(
      'Invalid booking status. Allowed actions: confirmed, rejected, completed.',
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

  booking.status = targetStatus as BookingStatus;
  if (typeof payload.statusNote === 'string' && payload.statusNote.trim()) {
    booking.statusNote = payload.statusNote.trim();
  }

  const now = new Date();
  if (targetStatus === 'confirmed') booking.confirmedAt = now;
  if (targetStatus === 'rejected') booking.rejectedAt = now;
  if (targetStatus === 'completed') booking.completedAt = now;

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
};
