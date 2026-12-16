import { fieldOf, isStringOfLength } from '../body.ts';
import { ACCOUNT_TTL_SECONDS } from '../constants.ts';
import { doc, tableName } from '../db.ts';
import { AppError } from '../errors.ts';
import { json, readJsonBody, requireUser } from '../http.ts';
import { newPayId } from '../ids.ts';
import type { HttpApiEvent, HttpResult } from '../types.ts';

/** POST /api/app/dues/pay: record a payment towards maintenance or the corpus fund. */
export async function payDues(event: HttpApiEvent): Promise<HttpResult> {
  const userId = requireUser(event);
  const body = readJsonBody(event);
  const head = fieldOf(body, 'head');
  if (head !== 'maintenance' && head !== 'corpus') throw new AppError('BAD_HEAD', 400);
  const amount = fieldOf(body, 'amount');
  if (!isStringOfLength(amount, 1, 20) || !(parseFloat(amount) > 0)) throw new AppError('BAD_AMOUNT', 400);
  const amountPaise = Math.round(parseFloat(amount) * 100);

  const t = event.requestContext.timeEpoch;
  const createdAt = new Date(t).toISOString();
  const expiresAt = Math.floor(t / 1000) + ACCOUNT_TTL_SECONDS;
  const payId = newPayId();
  await doc.put({
    TableName: tableName('AppTable'),
    Item: { pk: 'USER#' + userId, sk: 'PAY#' + payId, payId, userId, head, amountPaise, createdAt, expiresAt },
  });
  return json(201, { payId, head, amountPaise, createdAt });
}
