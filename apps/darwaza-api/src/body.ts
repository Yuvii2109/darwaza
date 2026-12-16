import { EMAIL_RE } from './constants.ts';
import { AppError } from './errors.ts';
import type { JsonValue } from './types.ts';

/** A top-level field of a JSON object body; undefined when the body is not a plain object or lacks the key. */
export function fieldOf(body: JsonValue | null, key: string): JsonValue | undefined {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return undefined;
  return Object.hasOwn(body, key) ? body[key] : undefined;
}

/** The `email` field exactly as typed. It must match EMAIL_RE after NFC and trim, else BAD_EMAIL 400. */
export function readEmail(body: JsonValue | null): string {
  const email = fieldOf(body, 'email');
  if (typeof email !== 'string' || !EMAIL_RE.test(email.normalize('NFC').trim())) {
    throw new AppError('BAD_EMAIL', 400);
  }
  return email;
}

/** A person's name field, trimmed. It must be 1 to 60 code points, else BAD_NAME 400. */
export function readName(body: JsonValue | null, key: 'name' | 'guestName'): string {
  const value = fieldOf(body, key);
  const name = typeof value === 'string' ? value.trim() : '';
  const length = [...name].length;
  if (length < 1 || length > 60) throw new AppError('BAD_NAME', 400);
  return name;
}

/** True for a string of `min` to `max` code points. */
export function isStringOfLength(value: JsonValue | undefined, min: number, max: number): value is string {
  if (typeof value !== 'string') return false;
  const length = [...value].length;
  return length >= min && length <= max;
}
