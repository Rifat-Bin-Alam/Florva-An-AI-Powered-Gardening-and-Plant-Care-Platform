import mongoose, { Schema } from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/environment.js';
import type { IUserDocument } from './user.interface.js';

/**
 * User Schema — matches V2 `users` collection in `florva`.
 * Roles: 'customer', 'gardener', 'admin'.
 */
const userSchema = new Schema<IUserDocument>(
  {
    name: {
      type: String,
      required: [true, 'Please provide your full name'],
      trim: true,
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Please provide an email address'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        'Please provide a valid email address',
      ],
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [6, 'Password must be at least 6 characters long'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['customer', 'gardener', 'admin'],
        message: '{VALUE} is not a valid Florva role',
      },
      default: 'customer',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      street: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      country: { type: String, default: 'Bangladesh' },
    },
    specialty: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    gardenerStatus: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
    },
    shopInfo: {
      shopName: { type: String, trim: true, maxlength: 100, default: '' },
      shopDescription: { type: String, trim: true, maxlength: 1000, default: '' },
      shopAddress: { type: String, trim: true, maxlength: 250, default: '' },
      city: { type: String, trim: true, maxlength: 80, default: '' },
      shopPhone: { type: String, trim: true, maxlength: 30, default: '' },
      shopLogo: { type: String, default: '' },
    },
    verification: {
      documentPath: { type: String, default: '', select: false },
      documentOriginalName: { type: String, default: '' },
      supportingNotes: { type: String, trim: true, maxlength: 800, default: '' },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
      reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      reviewNotes: { type: String, trim: true, maxlength: 500, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ role: 1, gardenerStatus: 1, createdAt: -1 });

// Automatically hash password whenever it is created or modified
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    next();
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function (
  enteredPassword: string
): Promise<boolean> {
  return bcrypt.compare(enteredPassword, this.password);
};

userSchema.methods.generateAuthToken = function (): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpire as SignOptions['expiresIn'],
  };
  return jwt.sign(
    {
      id: this._id,
      role: this.role,
      name: this.name,
      email: this.email,
    },
    env.jwtSecret,
    options
  );
};

export const User = mongoose.model<IUserDocument>('User', userSchema);
