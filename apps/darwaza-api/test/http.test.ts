import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AppError } from '../src/errors.ts';
import { appErrorResult, crashResult, json, readJsonBody, requireUser } from '../src/http.ts';
import { appEvent } from './fixtures/events.ts';

const JSON_TYPE = { 'content-type': 'application/json; charset=utf-8' };

function bodyEvent(body: string | undefined, isBase64Encoded = false) {
  return { ...appEvent('POST /api/app/signin', body), isBase64Encoded };
}

function throwsAppError(fn: () => unknown, code: string, status: number): void {
  assert.throws(fn, (err: unknown) => err instanceof AppError && err.code === code && err.status === status);
}

test('DH1 crashResult is a 500 with only the fixed message', () => {
  assert.deepEqual(crashResult(), { statusCode: 500, headers: JSON_TYPE, body: '{"message":"Something went wrong"}' });
});

test('DH2 appErrorResult carries code and the fixed message', () => {
  const r = appErrorResult(new AppError('NO_SUCH_ID', 404));
  assert.equal(r.statusCode, 404);
  assert.equal(r.body, '{"code":"NO_SUCH_ID","message":"No account with this email"}');
  assert.deepEqual(r.headers, JSON_TYPE);
});

test('DH3 json merges extra headers after the content type', () => {
  assert.deepEqual(json(200, { ok: true }, { 'x-extra': '1' }), {
    statusCode: 200,
    headers: { ...JSON_TYPE, 'x-extra': '1' },
    body: '{"ok":true}',
  });
});

test('DH4 readJsonBody parses JSON', () => {
  assert.deepEqual(readJsonBody(bodyEvent('{"email":"a@example.com"}')), { email: 'a@example.com' });
});

test('DH5 bad JSON is BAD_JSON 400', () => {
  throwsAppError(() => readJsonBody(bodyEvent('{bad')), 'BAD_JSON', 400);
});

test('DH6 a 2,049-byte body is TOO_LARGE 413; 2,048 bytes is read', () => {
  throwsAppError(() => readJsonBody(bodyEvent('"' + 'a'.repeat(2047) + '"')), 'TOO_LARGE', 413);
  assert.equal(readJsonBody(bodyEvent('"' + 'a'.repeat(2046) + '"')), 'a'.repeat(2046));
});

test('DH7 no body or an empty body is null', () => {
  assert.equal(readJsonBody(bodyEvent(undefined)), null);
  assert.equal(readJsonBody(bodyEvent('')), null);
});

function base64Of(text: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
}

test('DH8 base64 bodies are decoded as UTF-8, and the cap applies to the decoded bytes', () => {
  assert.deepEqual(readJsonBody(bodyEvent(base64Of('{"guestName":"सुनीता"}'), true)), { guestName: 'सुनीता' });
  const max = '"' + 'a'.repeat(2046) + '"'; // 2,048 bytes; its base64 text is 2,732 characters
  assert.equal(base64Of(max).length, 2732);
  assert.equal(readJsonBody(bodyEvent(base64Of(max), true)), 'a'.repeat(2046));
  throwsAppError(() => readJsonBody(bodyEvent(base64Of('"' + 'a'.repeat(2047) + '"'), true)), 'TOO_LARGE', 413);
  throwsAppError(() => readJsonBody(bodyEvent('%%%not-base64', true)), 'BAD_JSON', 400);
});

test('DH9 multi-byte characters count as UTF-8 bytes (3 per Devanagari letter)', () => {
  const at = '"' + 'स'.repeat(682) + '"'; // 2 + 682 * 3 = 2,048 bytes
  assert.equal(new TextEncoder().encode(at).byteLength, 2048);
  assert.equal(readJsonBody(bodyEvent(at)), 'स'.repeat(682));
  throwsAppError(() => readJsonBody(bodyEvent('"' + 'स'.repeat(682) + 'a"')), 'TOO_LARGE', 413);
});

test('DH10 a leading byte-order mark is not JSON: BAD_JSON 400', () => {
  throwsAppError(() => readJsonBody(bodyEvent('\uFEFF{"email":"a@example.com"}')), 'BAD_JSON', 400);
});

test('RU1 requireUser returns a valid user id', () => {
  const event = appEvent('GET /api/app/me', undefined, { 'x-darwaza-user': 'u_7c1e4a9b2d5f8036' });
  assert.equal(requireUser(event), 'u_7c1e4a9b2d5f8036');
});

test('RU2 no session header is NO_SESSION 401', () => {
  throwsAppError(() => requireUser(appEvent('GET /api/app/me', undefined)), 'NO_SESSION', 401);
});

test('RU3 an upper-case id is NO_SESSION 401', () => {
  const event = appEvent('GET /api/app/me', undefined, { 'x-darwaza-user': 'U_7C1E4A9B2D5F8036' });
  throwsAppError(() => requireUser(event), 'NO_SESSION', 401);
});
