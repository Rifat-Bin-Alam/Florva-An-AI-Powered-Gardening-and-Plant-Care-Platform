/**
 * Custom application error that carries an HTTP status code
 * and optional extra fields for structured API error responses.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly extras?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode = 500,
    extras?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.extras = extras;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}
