import type { NextFunction, Request, Response } from 'express';
import { ServiceBookingManager } from './service-booking.service.js';

const createBooking = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const booking = await ServiceBookingManager.createBooking(
      req.user!._id,
      req.body || {}
    );
    res.status(201).json({
      success: true,
      message: 'Service booking request submitted successfully.',
      booking,
    });
  } catch (error) {
    next(error);
  }
};

const getMyBookings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const bookings = await ServiceBookingManager.getCustomerBookings(
      req.user!._id
    );
    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

const getGardenerBookings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const bookings = await ServiceBookingManager.getGardenerBookings(
      req.user!._id,
      typeof req.query.status === 'string' ? req.query.status : undefined
    );
    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

const getAllBookings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const bookings = await ServiceBookingManager.getAllBookings(
      typeof req.query.status === 'string' ? req.query.status : undefined
    );
    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    next(error);
  }
};

const getBookingById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const booking = await ServiceBookingManager.getBookingById(
      req.params.id,
      req.user!
    );
    res.status(200).json({ success: true, booking });
  } catch (error) {
    next(error);
  }
};

const cancelBooking = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const booking = await ServiceBookingManager.cancelCustomerBooking(
      req.params.id,
      req.user!._id,
      req.body?.reason
    );
    res.status(200).json({
      success: true,
      message: 'Service booking cancelled successfully.',
      booking,
    });
  } catch (error) {
    next(error);
  }
};

const updateBookingStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const booking = await ServiceBookingManager.updateBookingStatus(
      req.params.id,
      req.user!._id,
      req.body || {}
    );
    res.status(200).json({
      success: true,
      message: `Booking marked as ${booking.status}.`,
      booking,
    });
  } catch (error) {
    next(error);
  }
};

const addStatusNote = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const booking = await ServiceBookingManager.addGardenerStatusNote(
      req.params.id,
      req.user!._id,
      req.body?.note
    );
    res.status(200).json({
      success: true,
      message: 'Status update note added.',
      booking,
    });
  } catch (error) {
    next(error);
  }
};

export const ServiceBookingController = {
  createBooking,
  getMyBookings,
  getGardenerBookings,
  getAllBookings,
  getBookingById,
  cancelBooking,
  updateBookingStatus,
  addStatusNote,
};
