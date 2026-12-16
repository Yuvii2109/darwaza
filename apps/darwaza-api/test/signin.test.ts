import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { app } from '../src/router.ts';
import { doc } from '../src/db.ts';
import { isAppError } from '../src/errors.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent } from './fixtures/events.ts';
import { rejectsWithAppError } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const signin = (body: string) => app(appEvent('POST /api/app/signin', body));
const ACCOUNT = {
  pk: 'ACCT#test.user@example.com',
  sk: 'ACCOUNT',
  userId: 'u_7c1e4a9b2d5f8036',
  name: 'Test User',
  flat: 'D-374',
  createdAt: '2026-12-17T14:30:00.000Z',
  expiresAt: 1797604200,
};

test('DZ7 an existing account signs in with exactly three fields', async () => {
  fake.answer = () => ({ Item: ACCOUNT });
  const r = await signin('{"email":"test.user@example.com"}');
  assert.equal(r.statusCode, 200);
  assert.equal(r.body, '{"userId":"u_7c1e4a9b2d5f8036","name":"Test User","flat":"D-374"}');
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0]?.op, 'GetItem');
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Key: { pk: 'ACCT#test.user@example.com', sk: 'ACCOUNT' },
  });
});

test('DZ8 the key uses the email exactly as typed (capitals miss the lowercased account)', async () => {
  await rejectsWithAppError(signin('{"email":"Test.User@Example.com"}'), 'NO_SUCH_ID', 404);
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Key: { pk: 'ACCT#Test.User@Example.com', sk: 'ACCOUNT' },
  });
});

test('DZ9 the NO_SUCH_ID throw is on line 14 of signin.ts', async () => {
  const err = await signin('{"email":"Test.User@Example.com"}').then(
    () => assert.fail('expected a rejection'),
    (e: unknown) => e,
  );
  assert.ok(isAppError(err));
  const frame = (err.stack ?? '').split('\n').find((line) => /^\s*at (async )?signIn\b/.test(line));
  assert.match(frame ?? '', /signin\.ts:14:\d+\)$/);
  const line14 = readFileSync(new URL('../src/auth/signin.ts', import.meta.url), 'utf8').split('\n')[13];
  assert.equal(line14?.trim(), "throw new AppError('NO_SUCH_ID', 404);");
});

test('DZ10 a non-string email is BAD_EMAIL 400 with no database call', async () => {
  await rejectsWithAppError(signin('{"email":42}'), 'BAD_EMAIL', 400);
  await rejectsWithAppError(signin('["a@example.com"]'), 'BAD_EMAIL', 400);
  await rejectsWithAppError(signin('null'), 'BAD_EMAIL', 400);
  assert.equal(fake.calls.length, 0);
});

test('DZ10b leading or trailing spaces pass validation but stay in the key', async () => {
  await rejectsWithAppError(signin('{"email":" test.user@example.com"}'), 'NO_SUCH_ID', 404);
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Key: { pk: 'ACCT# test.user@example.com', sk: 'ACCOUNT' },
  });
});

test('DZ14 an item with only pk, sk and userId answers with userId only', async () => {
  fake.answer = () => ({ Item: { pk: 'ACCT#test.user@example.com', sk: 'ACCOUNT', userId: 'u_7c1e4a9b2d5f8036' } });
  const r = await signin('{"email":"test.user@example.com"}');
  assert.equal(r.statusCode, 200);
  assert.equal(r.body, '{"userId":"u_7c1e4a9b2d5f8036"}');
});

test('HT1 a 2,049-byte sign-in body is TOO_LARGE 413', async () => {
  const body = JSON.stringify({ email: 'a@example.com', pad: 'x'.repeat(2049 - 34) });
  assert.equal(new TextEncoder().encode(body).byteLength, 2049);
  await rejectsWithAppError(signin(body), 'TOO_LARGE', 413);
});
