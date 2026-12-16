import { doc, tableName } from './db.ts';
import { AppError } from './errors.ts';
import { json, requireUser } from './http.ts';
import type { HttpApiEvent, HttpResult } from './types.ts';

interface Profile {
  userId: string;
  name: string;
  flat: string;
  vehicles: { type: string; slot: string }[];
}

/** GET /api/app/me: the signed-in resident's profile and parking. */
export async function getMe(event: HttpApiEvent): Promise<HttpResult> {
  const userId = requireUser(event);
  const out = await doc.get({ TableName: tableName('AppTable'), Key: { pk: 'USER#' + userId, sk: 'PROFILE' } });
  if (!out.Item) throw new AppError('NO_SESSION', 401);
  const r = out.Item as Profile;
  return json(200, {
    userId: r.userId,
    name: r.name,
    flat: r.flat,
    vehicles: r.vehicles.map((v) => ({ type: v.type, slot: v.slot })),
  });
}
