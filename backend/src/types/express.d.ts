import type { IUserDocument } from '../modules/user/user.interface.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUserDocument;
    }
  }
}

export {};
