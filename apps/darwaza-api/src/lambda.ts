import { isAppError } from './errors.ts';
import { appErrorResult, crashResult } from './http.ts';
import { app } from './router.ts';
import type { LambdaHandler } from './types.ts';

/** The plain Lambda entry point: AppError → its 4xx body, anything else → 500. Never throws; logs nothing. */
export const handler: LambdaHandler = async (event) => {
  try {
    return await app(event);
  } catch (err) {
    return isAppError(err) ? appErrorResult(err) : crashResult();
  }
};
