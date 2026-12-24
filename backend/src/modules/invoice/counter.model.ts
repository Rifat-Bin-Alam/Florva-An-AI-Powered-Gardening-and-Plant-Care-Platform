import mongoose, { Schema } from 'mongoose';

interface ICounter {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = mongoose.model<ICounter>('Counter', counterSchema);

/**
 * Atomically allocate the next sequential invoice code for the given calendar year.
 * Retries on duplicate key error (E11000) to handle cold-start concurrent upserts safely.
 * Example: FLV-INV-2026-000001
 */
export const generateNextInvoiceCode = async (): Promise<string> => {
  const year = new Date().getFullYear();
  const counterKey = `invoice_${year}`;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const updated = await Counter.findOneAndUpdate(
        { _id: counterKey },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
      );

      const padded = String(updated.seq).padStart(6, '0');
      return `FLV-INV-${year}-${padded}`;
    } catch (err: unknown) {
      const mongoErr = err as { code?: number };
      if (mongoErr.code === 11000 && attempt < 3) {
        continue;
      }
      throw err;
    }
  }

  throw new Error('Failed to generate unique sequential invoice code.');
};
