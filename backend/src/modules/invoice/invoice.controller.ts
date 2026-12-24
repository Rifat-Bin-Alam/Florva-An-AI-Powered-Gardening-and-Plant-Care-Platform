import type { NextFunction, Request, Response } from 'express';
import { buildInvoicePdfBuffer } from './invoice.pdf.js';
import { InvoiceService } from './invoice.service.js';

const getMyInvoices = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetType =
      typeof req.query.type === 'string' ? req.query.type : undefined;
    const invoices = await InvoiceService.getCustomerInvoices(
      req.user!._id,
      targetType
    );
    res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    next(error);
  }
};

const getGardenerInvoices = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const invoices = await InvoiceService.getGardenerInvoices(req.user!._id);
    res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    next(error);
  }
};

const getAdminInvoices = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const targetType =
      typeof req.query.type === 'string' ? req.query.type : undefined;
    const invoices = await InvoiceService.getAdminInvoices(targetType);
    res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    next(error);
  }
};

const getInvoiceById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const invoice = await InvoiceService.getInvoiceByIdOrCode(
      req.params.id,
      req.user!
    );
    res.status(200).json({ success: true, invoice });
  } catch (error) {
    next(error);
  }
};

const getInvoiceByOrder = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const invoice = await InvoiceService.getInvoiceByOrderId(
      req.params.orderId,
      req.user!
    );
    res.status(200).json({ success: true, invoice });
  } catch (error) {
    next(error);
  }
};

const getInvoiceByBooking = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const invoice = await InvoiceService.getInvoiceByBookingId(
      req.params.bookingId,
      req.user!
    );
    res.status(200).json({ success: true, invoice });
  } catch (error) {
    next(error);
  }
};

const downloadInvoicePdf = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const invoice = await InvoiceService.getInvoiceByIdOrCode(
      req.params.id,
      req.user!
    );
    const pdfBuffer = await buildInvoicePdfBuffer(invoice);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${invoice.invoiceCode}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

export const InvoiceController = {
  getMyInvoices,
  getGardenerInvoices,
  getAdminInvoices,
  getInvoiceById,
  getInvoiceByOrder,
  getInvoiceByBooking,
  downloadInvoicePdf,
};
