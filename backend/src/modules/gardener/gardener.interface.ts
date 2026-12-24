import type { GardenerStatus } from '../user/user.interface.js';

export type ReviewDecision = 'approved' | 'rejected';

export interface GardenerReviewPayload {
  decision?: string;
  reviewNotes?: string;
}

export interface GardenerApplicationQuery {
  status?: string;
}

export interface FormattedGardenerApplication {
  _id: unknown;
  name: string;
  email: string;
  phone: string;
  specialty: string;
  gardenerStatus: GardenerStatus;
  shopInfo: Record<string, unknown>;
  verification: {
    documentOriginalName?: string;
    supportingNotes?: string;
    submittedAt?: Date;
    reviewedAt?: Date | null;
    reviewedBy?: unknown;
    reviewNotes?: string;
    hasVerificationDocument: boolean;
  };
  isActive: boolean;
  createdAt?: Date;
}
