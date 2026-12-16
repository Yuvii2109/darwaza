import { getMe } from './me.ts';
import { signIn } from './auth/signin.ts';
import { signUp } from './auth/signup.ts';
import type { DarwazaRouteKey } from './constants.ts';
import { payDues } from './dues/pay.ts';
import { AppError } from './errors.ts';
import { getGuestPass } from './guests/pass.ts';
import { preapproveGuest } from './guests/preapprove.ts';
import type { AppHandler } from './types.ts';

const ROUTES: ReadonlyMap<string, AppHandler> = new Map<DarwazaRouteKey, AppHandler>([
  ['POST /api/app/signup', signUp],
  ['POST /api/app/signin', signIn],
  ['GET /api/app/me', getMe],
  ['GET /api/app/guests/{id}/pass', getGuestPass],
  ['POST /api/app/dues/pay', payDues],
  ['POST /api/app/guests/preapprove', preapproveGuest],
]);

/** The raw app: dispatches on the route key. It throws AppError for 4xx answers and lets crashes escape. */
export const app: AppHandler = async (event) => {
  const route = ROUTES.get(event.routeKey);
  if (route === undefined) throw new AppError('NOT_FOUND', 404);
  return route(event);
};
