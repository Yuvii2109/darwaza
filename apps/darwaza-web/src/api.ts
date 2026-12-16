// Typed helpers for the six Darwaza API routes.
// Every helper resolves to an ApiResult and never throws.

import { CRASH_MESSAGE, ERROR_MESSAGES, HEADER_USER } from './constants.ts';
import type { ErrorCode } from './constants.ts';
import { COPY } from './copy.ts';
import { getUserId } from './session.ts';

export type ApiMethod = 'GET' | 'POST';

export type ApiRouteKey =
  | 'POST /api/app/signup'
  | 'POST /api/app/signin'
  | 'GET /api/app/me'
  | 'GET /api/app/guests/{id}/pass'
  | 'POST /api/app/dues/pay'
  | 'POST /api/app/guests/preapprove';

/**
 * `code` is a server ErrorCode, or one made in the browser:
 * `NO_SESSION` (no session, nothing sent), `NETWORK`, `RATE_LIMITED`, `CRASH` (a 500 from
 * the API's own crash handler) or `HTTP_<status>`.
 */
export interface ApiError {
  code: string;
  message: string;
}

/** `status` is the HTTP status, or 0 when there was no response. */
export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: ApiError };

export interface Resident {
  userId: string;
  name: string;
  flat: string;
}

export interface Vehicle {
  type: string;
  slot: string;
}

export interface Me extends Resident {
  vehicles?: Vehicle[];
}

export interface Payment {
  payId: string;
  head: string;
  amountPaise: number;
  createdAt: string;
}

export interface GuestPassCreated {
  passId: string;
  guestName: string;
  when: string;
  validOn: string;
}

export interface GuestPassView {
  passId: string;
  guestName: string;
  validOn: string;
  token: string;
}

export const CLIENT_MESSAGES = {
  NETWORK: COPY.networkError,
  RATE_LIMITED: COPY.rateLimited,
  HTTP: COPY.httpError,
} as const;

export const CRASH_CODE = 'CRASH';

// ---------------------------------------------------------------------------
// Observer: one call per parsed response, like an HTTP interceptor.

export interface ApiObservation {
  method: ApiMethod;
  route: ApiRouteKey;
  status: number;
  /** The result's error code, or null for a 2xx result. */
  code: string | null;
  headers: Headers;
}

export type ApiObserver = (observation: ApiObservation) => void;

let observer: ApiObserver | null = null;

/** Sets (or, with null, removes) the function called after each parsed response. */
export function setApiObserver(fn: ApiObserver | null): void {
  observer = fn;
}

function notifyObserver(observation: ApiObservation): void {
  const fn = observer;
  if (fn === null) return;
  try {
    const returned: unknown = fn(observation);
    if (returned instanceof Promise) returned.catch(ignoreError);
  } catch {
    // An observer must never break the app.
  }
}

function ignoreError(): void {
  // Deliberately empty.
}

// ---------------------------------------------------------------------------
// Response mapping: a 2xx JSON object is ok; any other response becomes an ApiError.

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isErrorCode(code: string): code is ErrorCode {
  return Object.hasOwn(ERROR_MESSAGES, code);
}

function failure<T>(status: number, code: string, message: string): ApiResult<T> {
  return { ok: false, status, error: { code, message } };
}

/** The error for a non-2xx response, from its status and body text. */
export function errorFromBody(status: number, bodyText: string): ApiError {
  const body = parseJson(bodyText);
  if (isRecord(body)) {
    const { code, message } = body;
    if (typeof code === 'string' && code !== '') {
      if (typeof message === 'string') return { code, message };
      return { code, message: isErrorCode(code) ? ERROR_MESSAGES[code] : CLIENT_MESSAGES.HTTP };
    }
    if (message === CRASH_MESSAGE) return { code: CRASH_CODE, message: CRASH_MESSAGE };
  }
  if (status === 429) return { code: 'RATE_LIMITED', message: CLIENT_MESSAGES.RATE_LIMITED };
  return { code: `HTTP_${status}`, message: CLIENT_MESSAGES.HTTP };
}

/** The result for a response: 2xx with a JSON object body is ok, anything else is an error. */
export function resultOf<T>(status: number, bodyText: string): ApiResult<T> {
  if (status >= 200 && status <= 299) {
    const data = parseJson(bodyText);
    if (isRecord(data)) return { ok: true, status, data: data as T };
    return failure(status, `HTTP_${status}`, CLIENT_MESSAGES.HTTP);
  }
  return { ok: false, status, error: errorFromBody(status, bodyText) };
}

/**
 * The text a screen shows for an error. Known codes show our own fixed texts;
 * a server text we do not know is never shown.
 */
export function messageOf(error: ApiError): string {
  const { code } = error;
  if (isErrorCode(code)) return ERROR_MESSAGES[code];
  if (code === CRASH_CODE) return COPY.crashError;
  if (code === 'NETWORK') return CLIENT_MESSAGES.NETWORK;
  if (code === 'RATE_LIMITED') return CLIENT_MESSAGES.RATE_LIMITED;
  return CLIENT_MESSAGES.HTTP;
}

// ---------------------------------------------------------------------------
// Requests.

interface RequestSpec {
  method: ApiMethod;
  route: ApiRouteKey;
  path: string;
  body?: Record<string, string>;
  needsSession: boolean;
}

async function request<T>(spec: RequestSpec): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (spec.needsSession) {
    const userId = getUserId();
    if (userId === null) return failure(0, 'NO_SESSION', ERROR_MESSAGES.NO_SESSION);
    headers[HEADER_USER] = userId;
  }
  if (spec.body !== undefined) headers['content-type'] = 'application/json';
  const init: RequestInit = { method: spec.method, headers };
  if (spec.body !== undefined) init.body = JSON.stringify(spec.body);

  let status: number;
  let responseHeaders: Headers;
  let bodyText: string;
  try {
    // Looked up on every call, so a fetch wrapped after this module loaded is used.
    const response = await globalThis.fetch(spec.path, init);
    status = response.status;
    responseHeaders = response.headers;
    bodyText = await response.text();
  } catch {
    return failure(0, 'NETWORK', CLIENT_MESSAGES.NETWORK);
  }

  const result = resultOf<T>(status, bodyText);
  notifyObserver({
    method: spec.method,
    route: spec.route,
    status,
    code: result.ok ? null : result.error.code,
    headers: responseHeaders,
  });
  return result;
}

/** `POST /api/app/signup`. The email and name are sent exactly as typed. */
export function signUp(body: { email: string; name: string }): Promise<ApiResult<Resident>> {
  return request({
    method: 'POST',
    route: 'POST /api/app/signup',
    path: '/api/app/signup',
    body: { email: body.email, name: body.name },
    needsSession: false,
  });
}

/** `POST /api/app/signin`. The email is sent exactly as typed (never trimmed or lowercased). */
export function signIn(body: { email: string }): Promise<ApiResult<Resident>> {
  return request({
    method: 'POST',
    route: 'POST /api/app/signin',
    path: '/api/app/signin',
    body: { email: body.email },
    needsSession: false,
  });
}

/** `GET /api/app/me`: the signed-in resident. */
export function getMe(): Promise<ApiResult<Me>> {
  return request({ method: 'GET', route: 'GET /api/app/me', path: '/api/app/me', needsSession: true });
}

/** `GET /api/app/guests/{id}/pass`: a guest pass with its token. */
export function getGuestPass(passId: string): Promise<ApiResult<GuestPassView>> {
  return request({
    method: 'GET',
    route: 'GET /api/app/guests/{id}/pass',
    path: `/api/app/guests/${encodeURIComponent(passId)}/pass`,
    needsSession: true,
  });
}

/** `POST /api/app/dues/pay`. `amount` is the amount box text as shown, for example `1,00,000`. */
export function payDues(body: { head: string; amount: string }): Promise<ApiResult<Payment>> {
  return request({
    method: 'POST',
    route: 'POST /api/app/dues/pay',
    path: '/api/app/dues/pay',
    body: { head: body.head, amount: body.amount },
    needsSession: true,
  });
}

/** `POST /api/app/guests/preapprove`. Values are sent as typed. */
export function preapproveGuest(body: {
  guestName: string;
  phone: string;
  when: string;
}): Promise<ApiResult<GuestPassCreated>> {
  return request({
    method: 'POST',
    route: 'POST /api/app/guests/preapprove',
    path: '/api/app/guests/preapprove',
    body: { guestName: body.guestName, phone: body.phone, when: body.when },
    needsSession: true,
  });
}
