import { ERROR_MESSAGES, type ErrorCode } from './constants.ts';

/** A 4xx answer. The message is fixed product text, never a value from the request. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, status: number) {
    super(ERROR_MESSAGES[code]);
    this.name = 'AppError'; // set explicitly so it survives minifiers and bundlers
    this.code = code;
    this.status = status;
  }
}

/** Structural check (not instanceof), so an AppError from another copy of this module still counts. */
export function isAppError(err: unknown): err is AppError {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { name?: unknown; code?: unknown; status?: unknown; message?: unknown };
  return e.name === 'AppError' && typeof e.code === 'string' && typeof e.status === 'number' && typeof e.message === 'string';
}
