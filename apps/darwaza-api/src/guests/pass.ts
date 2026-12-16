import { PASS_ID_RE } from '../constants.ts';
import { doc, tableName } from '../db.ts';
import { AppError } from '../errors.ts';
import { json, requireUser } from '../http.ts';
import type { HttpApiEvent, HttpResult } from '../types.ts';

interface GuestPass {
  passId: string;
  userId: string;
  flat: string;
  guestName: string;
  validOn: string;
}

/** GET /api/app/guests/{id}/pass: one of the resident's guest passes, with the token the gate scans. */
export async function getGuestPass(event: HttpApiEvent): Promise<HttpResult> {
  const userId = requireUser(event);
  const id = event.pathParameters?.id;
  if (id === undefined || !PASS_ID_RE.test(id)) throw new AppError('BAD_ID', 400);
  const out = await doc.get({ TableName: tableName('AppTable'), Key: { pk: 'PASS#' + id, sk: 'PASS' } });
  const pass = out.Item as GuestPass | undefined;
  if (pass === undefined || pass.userId !== userId) throw new AppError('NO_SUCH_PASS', 404);
  const { passId, guestName, flat, validOn } = pass;
  const token = btoa(JSON.stringify({ g: guestName, f: flat, d: validOn }));
  return json(200, { passId, guestName, validOn, token });
}
