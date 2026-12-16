import { BODY_MAX_BYTES, CRASH_MESSAGE, HEADER_USER, USER_ID_RE } from './constants.ts';
import { AppError } from './errors.ts';
import type { HttpApiEvent, HttpResult, JsonValue } from './types.ts';

/** A JSON response. Every response Darwaza sends goes through here. */
export function json(statusCode: number, body: JsonValue, headers?: Record<string, string>): HttpResult {
  return {
    statusCode,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
    body: JSON.stringify(body),
  };
}

/** The 4xx answer for an AppError: { code, message }. */
export function appErrorResult(err: AppError, headers?: Record<string, string>): HttpResult {
  return json(err.status, { code: err.code, message: err.message }, headers);
}

/** The 500 answer for anything that is not an AppError. It never carries the error's text. */
export function crashResult(headers?: Record<string, string>): HttpResult {
  return json(500, { message: CRASH_MESSAGE }, headers);
}

/**
 * The parsed JSON body, or null when there is none.
 * Over BODY_MAX_BYTES (UTF-8, after base64 decoding) → TOO_LARGE 413; not JSON → BAD_JSON 400.
 */
export function readJsonBody(event: HttpApiEvent): JsonValue | null {
  if (event.body === undefined || event.body === '') return null;
  let text: string;
  let size: number;
  if (event.isBase64Encoded) {
    const bytes = base64Bytes(event.body);
    size = bytes.byteLength;
    text = new TextDecoder().decode(bytes);
  } else {
    text = event.body;
    size = new TextEncoder().encode(text).byteLength;
  }
  if (size > BODY_MAX_BYTES) throw new AppError('TOO_LARGE', 413);
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    throw new AppError('BAD_JSON', 400);
  }
}

function base64Bytes(text: string): Uint8Array {
  try {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  } catch {
    throw new AppError('BAD_JSON', 400);
  }
}

/** The signed-in user's id from the x-darwaza-user header, or NO_SESSION 401. */
export function requireUser(event: HttpApiEvent): string {
  const userId = event.headers[HEADER_USER];
  if (userId === undefined || !USER_ID_RE.test(userId)) throw new AppError('NO_SESSION', 401);
  return userId;
}
