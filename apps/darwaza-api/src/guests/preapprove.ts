import { fieldOf, readName } from '../body.ts';
import { ACCOUNT_TTL_SECONDS, PHONE_RE } from '../constants.ts';
import { doc, tableName } from '../db.ts';
import { AppError } from '../errors.ts';
import { json, readJsonBody, requireUser } from '../http.ts';
import { flatOf, newPassId } from '../ids.ts';
import type { HttpApiEvent, HttpResult } from '../types.ts';

const DAY_MS = 86_400_000;

/** POST /api/app/guests/preapprove: a gate pass for a guest arriving today or tomorrow. */
export async function preapproveGuest(event: HttpApiEvent): Promise<HttpResult> {
  const userId = requireUser(event);
  const body = readJsonBody(event);
  const guestName = readName(body, 'guestName');
  const phone = fieldOf(body, 'phone');
  if (typeof phone !== 'string' || !PHONE_RE.test(phone)) throw new AppError('BAD_PHONE', 400);
  const when = fieldOf(body, 'when');
  if (when !== 'today' && when !== 'tomorrow') throw new AppError('BAD_WHEN', 400);

  const today = new Date().toISOString().slice(0, 10);
  const validOn = when === 'today' ? today : new Date(Date.parse(today) + DAY_MS).toISOString().slice(0, 10);

  const t = event.requestContext.timeEpoch;
  const passId = newPassId();
  await doc.put({
    TableName: tableName('AppTable'),
    Item: {
      pk: 'PASS#' + passId,
      sk: 'PASS',
      passId,
      userId,
      flat: flatOf(userId),
      guestName,
      phone,
      when,
      validOn,
      createdAt: new Date(t).toISOString(),
      expiresAt: Math.floor(t / 1000) + ACCOUNT_TTL_SECONDS,
    },
  });
  return json(201, { passId, guestName, when, validOn });
}
