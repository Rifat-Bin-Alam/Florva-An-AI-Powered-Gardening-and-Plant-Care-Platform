import type { Types } from 'mongoose';
import { AppError } from '../../utils/appError.js';
import {
  deleteMediaImage,
  deletePrivateVerificationPdf,
  processAndSaveMediaImage,
  savePrivateVerificationPdf,
} from '../../middlewares/upload.middleware.js';
import { User } from '../user/user.model.js';
import { UserService } from '../user/user.service.js';
import type { SafeUserResponse } from '../user/user.interface.js';
import type {
  GardenerApplyPayload,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from './auth.interface.js';

interface GardenerUploadFiles {
  verificationDocument?: Express.Multer.File[];
  shopLogo?: Express.Multer.File[];
}

const registerCustomer = async (
  payload: RegisterPayload
): Promise<{ token: string; user: SafeUserResponse }> => {
  const { name, email, password, phone, address, role } = payload;

  if (!name || !email || !password) {
    throw new AppError(
      'Please provide full name, email address, and password',
      400
    );
  }

  if (password.length < 6) {
    throw new AppError('Password must be at least 6 characters long', 400);
  }

  // Block public creation of admin accounts and unverified gardener accounts
  const requestedRole = (role || 'customer').toLowerCase().trim();
  if (requestedRole === 'admin') {
    throw new AppError(
      'Administrator accounts cannot be created via public registration. Administrator accounts must be provisioned securely.',
      403
    );
  }
  if (requestedRole === 'gardener') {
    throw new AppError(
      'Gardener accounts require shop details and PDF verification via the Gardener Application page (/api/auth/gardener-apply).',
      400
    );
  }

  const cleanEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: cleanEmail });
  if (existingUser) {
    throw new AppError('An account with this email address already exists', 400);
  }

  const user = await User.create({
    name: name.trim(),
    email: cleanEmail,
    password,
    role: 'customer',
    gardenerStatus: 'none',
    phone: phone ? phone.trim() : '',
    address:
      typeof address === 'string' ? { street: address } : address || {},
  });

  const token = user.generateAuthToken();
  return { token, user: UserService.formatUserResponse(user) };
};

const applyAsGardener = async (
  payload: GardenerApplyPayload,
  files?: GardenerUploadFiles
) => {
  let savedPdfName = '';
  let savedLogoPath = '';

  try {
    const {
      name,
      email,
      phone,
      password,
      shopName,
      shopDescription,
      shopAddress,
      city,
      shopPhone,
      supportingNotes = '',
    } = payload;

    if (!name || !email || !phone || !password) {
      throw new AppError(
        'Please provide your full name, email, phone number, and password.',
        400
      );
    }

    if (password.length < 6) {
      throw new AppError('Password must be at least 6 characters long.', 400);
    }

    if (!shopName || !shopDescription || !shopAddress || !city || !shopPhone) {
      throw new AppError(
        'Please provide all required shop details (Shop name, description, address, city, and shop phone).',
        400
      );
    }

    const pdfFile = files?.verificationDocument?.[0];
    if (!pdfFile) {
      throw new AppError(
        'A shop verification document in PDF format is required.',
        400
      );
    }

    const cleanEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      throw new AppError(
        'An account or application with this email address already exists.',
        400
      );
    }

    try {
      const pdfResult = await savePrivateVerificationPdf(pdfFile.buffer);
      savedPdfName = pdfResult.fileName;
    } catch (pdfErr) {
      const msg = pdfErr instanceof Error ? pdfErr.message : 'Invalid PDF file.';
      throw new AppError(msg, 400);
    }

    const logoFile = files?.shopLogo?.[0];
    if (logoFile) {
      try {
        const logoResult = await processAndSaveMediaImage(
          logoFile.buffer,
          'shops'
        );
        savedLogoPath = logoResult.relativePath;
      } catch (logoErr) {
        const msg =
          logoErr instanceof Error ? logoErr.message : 'Invalid shop logo image.';
        throw new AppError(msg, 400);
      }
    }

    const user = await User.create({
      name: name.trim(),
      email: cleanEmail,
      password,
      role: 'gardener',
      phone: phone.trim(),
      specialty: shopName.trim(),
      gardenerStatus: 'pending',
      shopInfo: {
        shopName: shopName.trim(),
        shopDescription: shopDescription.trim(),
        shopAddress: shopAddress.trim(),
        city: city.trim(),
        shopPhone: shopPhone.trim(),
        shopLogo: savedLogoPath,
      },
      verification: {
        documentPath: savedPdfName,
        documentOriginalName: pdfFile.originalname || 'verification.pdf',
        supportingNotes:
          typeof supportingNotes === 'string' ? supportingNotes.trim() : '',
        submittedAt: new Date(),
      },
    });

    return {
      id: user._id,
      name: user.name,
      email: user.email,
      shopName: user.shopInfo.shopName,
      gardenerStatus: user.gardenerStatus,
      submittedAt: user.verification.submittedAt,
    };
  } catch (error) {
    if (savedPdfName) deletePrivateVerificationPdf(savedPdfName);
    if (savedLogoPath) deleteMediaImage(savedLogoPath, 'shops');
    throw error;
  }
};

const loginUser = async (
  payload: LoginPayload
): Promise<{ token: string; user: SafeUserResponse }> => {
  const { email, password } = payload;

  if (!email || !password) {
    throw new AppError('Please provide both email address and password', 400);
  }

  const cleanEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: cleanEmail }).select('+password');

  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError(
      'Your account has been deactivated. Please contact platform administration.',
      403
    );
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    throw new AppError('Invalid email or password', 401);
  }

  // Block pending or rejected gardeners from signing in until admin approval
  if (user.role === 'gardener') {
    if (user.gardenerStatus === 'pending') {
      throw new AppError(
        'Your gardener shop application is currently pending administrator review.',
        403,
        { gardenerStatus: 'pending' }
      );
    }
    if (user.gardenerStatus === 'rejected') {
      const note = user.verification?.reviewNotes
        ? ` Reason: ${user.verification.reviewNotes}`
        : '';
      throw new AppError(
        `Your gardener shop application was rejected.${note}`,
        403,
        { gardenerStatus: 'rejected' }
      );
    }
  }

  const token = user.generateAuthToken();
  return { token, user: UserService.formatUserResponse(user) };
};

const updateUserProfile = async (
  userId: Types.ObjectId,
  payload: UpdateProfilePayload
): Promise<SafeUserResponse> => {
  const { name, phone, address, specialty } = payload;
  const user = await User.findById(userId);

  if (!user) {
    throw new AppError('User not found', 404);
  }

  if (name) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();
  if (specialty !== undefined && user.role === 'gardener') {
    user.specialty = specialty.trim();
  }
  if (address) {
    if (typeof address === 'string') {
      user.address.street = address;
    } else {
      user.address = { ...user.address, ...address };
    }
  }

  await user.save();
  return UserService.formatUserResponse(user);
};

export const AuthService = {
  registerCustomer,
  applyAsGardener,
  loginUser,
  updateUserProfile,
};
