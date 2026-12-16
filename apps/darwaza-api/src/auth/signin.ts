import { readEmail } from '../body.ts';
import { doc, tableName } from '../db.ts';
import { AppError } from '../errors.ts';
import { json, readJsonBody } from '../http.ts';
import type { HttpApiEvent, HttpResult, Item, JsonValue } from '../types.ts';

/** POST /api/app/signin: passwordless sign-in by email. */
export async function signIn(event: HttpApiEvent): Promise<HttpResult> {
  const email = readEmail(readJsonBody(event));
  const key = { pk: 'ACCT#' + email, sk: 'ACCOUNT' };
  const out = await doc.get({ TableName: tableName('AppTable'), Key: key });
  const account = out.Item as Item | undefined;
  if (account === undefined) {
    throw new AppError('NO_SUCH_ID', 404);
  }
  const body: { [field: string]: JsonValue } = {};
  for (const field of ['userId', 'name', 'flat'] as const) {
    const value = account[field];
    if (value !== undefined) body[field] = value;
  }
  return json(200, body);
}
