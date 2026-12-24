import fs from 'fs';
import mongoose from 'mongoose';
import { AppError } from '../../utils/appError.js';
import { getPrivateVerificationPdfPath } from '../../middlewares/upload.middleware.js';
import { User } from '../user/user.model.js';
import type { GardenerStatus } from '../user/user.interface.js';
import type {
  FormattedGardenerApplication,
  GardenerApplicationQuery,
  GardenerReviewPayload,
} from './gardener.interface.js';

const getGardenerApplications = async (
  query: GardenerApplicationQuery
): Promise<FormattedGardenerApplication[]> => {
  const { status = 'all' } = query;
  const filter: Record<string, unknown> = { role: 'gardener' };

  if (status && ['pending', 'approved', 'rejected', 'none'].includes(status)) {
    filter.gardenerStatus = status;
  }

  const applicants = await User.find(filter)
    .select(
      'name email phone specialty gardenerStatus shopInfo verification.documentOriginalName verification.supportingNotes verification.submittedAt verification.reviewedAt verification.reviewNotes verification.documentPath isActive createdAt'
    )
    .populate('verification.reviewedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();

  return applicants.map((app) => {
    const hasDoc = Boolean(app.verification && app.verification.documentPath);
    const verification = app.verification
      ? {
          documentOriginalName: app.verification.documentOriginalName || '',
          supportingNotes: app.verification.supportingNotes || '',
          submittedAt: app.verification.submittedAt || app.createdAt,
          reviewedAt: app.verification.reviewedAt || null,
          reviewedBy: app.verification.reviewedBy || null,
          reviewNotes: app.verification.reviewNotes || '',
          hasVerificationDocument: hasDoc,
        }
      : { hasVerificationDocument: false };

    const normalizedStatus: GardenerStatus =
      app.gardenerStatus === 'none'
        ? 'approved'
        : app.gardenerStatus || 'approved';

    return {
      _id: app._id,
      name: app.name,
      email: app.email,
      phone: app.phone || '',
      specialty: app.specialty || '',
      gardenerStatus: normalizedStatus,
      shopInfo: (app.shopInfo || {}) as unknown as Record<string, unknown>,
      verification,
      isActive: app.isActive,
      createdAt: app.createdAt,
    };
  });
};

const getVerificationDocumentFile = async (
  applicantId: string
): Promise<{ fullPath: string; safeDownloadName: string }> => {
  if (!mongoose.Types.ObjectId.isValid(applicantId)) {
    throw new AppError('Invalid applicant ID format.', 400);
  }

  const applicant = await User.findById(applicantId).select(
    '+verification.documentPath'
  );
  if (!applicant || applicant.role !== 'gardener') {
    throw new AppError('Gardener application not found.', 404);
  }

  const storedFileName = applicant.verification?.documentPath;
  if (!storedFileName) {
    throw new AppError('No verification PDF attached to this account.', 404);
  }

  const fullPath = getPrivateVerificationPdfPath(storedFileName);
  if (!fullPath || !fs.existsSync(fullPath)) {
    throw new AppError('Verification PDF file not found on server.', 404);
  }

  const safeDownloadName = (
    applicant.verification.documentOriginalName || 'verification.pdf'
  ).replace(/[^a-zA-Z0-9._-]/g, '_');

  return { fullPath, safeDownloadName };
};

const reviewGardenerApplication = async (
  applicantId: string,
  adminUserId: string,
  payload: GardenerReviewPayload
) => {
  const { decision, reviewNotes = '' } = payload;

  if (!mongoose.Types.ObjectId.isValid(applicantId)) {
    throw new AppError('Invalid applicant ID format.', 400);
  }

  if (decision !== 'approved' && decision !== 'rejected') {
    throw new AppError(
      'Decision must be either "approved" or "rejected".',
      400
    );
  }

  if (applicantId === adminUserId) {
    throw new AppError(
      'Administrators cannot self-approve their own account.',
      403
    );
  }

  const applicant = await User.findById(applicantId);
  if (!applicant || applicant.role !== 'gardener') {
    throw new AppError('Gardener application not found.', 404);
  }

  applicant.gardenerStatus = decision;
  applicant.verification.reviewedAt = new Date();
  applicant.verification.reviewedBy = new mongoose.Types.ObjectId(adminUserId);
  applicant.verification.reviewNotes =
    typeof reviewNotes === 'string' ? reviewNotes.trim() : '';

  await applicant.save();

  return {
    _id: applicant._id,
    name: applicant.name,
    email: applicant.email,
    gardenerStatus: applicant.gardenerStatus,
    reviewedAt: applicant.verification.reviewedAt,
    reviewNotes: applicant.verification.reviewNotes,
  };
};

export const GardenerService = {
  getGardenerApplications,
  getVerificationDocumentFile,
  reviewGardenerApplication,
};
