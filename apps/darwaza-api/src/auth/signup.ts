import { readEmail, readName } from '../body.ts';
import { ACCOUNT_TTL_SECONDS } from '../constants.ts';
import { doc, tableName } from '../db.ts';
import { isDisposableDomain } from '../disposable.ts';
import { AppError } from '../errors.ts';
import { json, readJsonBody } from '../http.ts';
import { flatOf, newUserId } from '../ids.ts';
import type { HttpApiEvent, HttpResult } from '../types.ts';

/** POST /api/app/signup: create an account (keyed by email) and the user's profile. */
export async function signUp(event: HttpApiEvent): Promise<HttpResult> {
  const body = readJsonBody(event);
  const email = readEmail(body);
  const name = readName(body, 'name');
  const canonicalEmail = email.trim().toLowerCase();
  const domain = canonicalEmail.slice(canonicalEmail.lastIndexOf('@') + 1);
  if (isDisposableDomain(domain)) {
    throw new AppError('DISPOSABLE_EMAIL', 400);
  }

  const t = event.requestContext.timeEpoch;
  const createdAt = new Date(t).toISOString();
  const expiresAt = Math.floor(t / 1000) + ACCOUNT_TTL_SECONDS;
  const userId = newUserId();
  const flat = flatOf(userId);

  try {
    await doc.put({
      TableName: tableName('AppTable'),
      Item: { pk: 'ACCT#' + canonicalEmail, sk: 'ACCOUNT', userId, name, flat, createdAt, expiresAt },
      ConditionExpression: 'attribute_not_exists(pk)',
    });
  } catch (err) {
    if (errorName(err) === 'ConditionalCheckFailedException') throw new AppError('ALREADY_REGISTERED', 409);
    throw err;
  }
  await doc.put({
    TableName: tableName('AppTable'),
    Item: { pk: 'USER#' + userId, sk: 'PROFILE', userId, name, flat, vehicles: [], createdAt, expiresAt },
  });
  return json(201, { userId, name, flat });
}

function errorName(err: unknown): unknown {
  return typeof err === 'object' && err !== null && 'name' in err ? err.name : undefined;
}
