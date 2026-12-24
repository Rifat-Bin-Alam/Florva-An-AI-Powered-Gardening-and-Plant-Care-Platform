import type { Document, Types } from 'mongoose';

export type ModerationAction = 'hide' | 'restore' | 'remove_reply';

export interface IGardenerReply {
  gardener: Types.ObjectId | null;
  comment: string;
  repliedAt: Date | null;
}

export interface IModerationLog {
  action: ModerationAction;
  reason: string;
  moderatedBy: Types.ObjectId;
  moderatedAt: Date;
}

export interface IReview {
  customer: Types.ObjectId;
  product: Types.ObjectId;
  order: Types.ObjectId;
  rating: number;
  title: string;
  comment: string;
  gardenerReply: IGardenerReply;
  isHidden: boolean;
  moderationLogs: IModerationLog[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IReviewDocument extends IReview, Document {
  _id: Types.ObjectId;
}

export interface RatingSummary {
  averageRating: number;
  totalReviews: number;
}
