import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { doc } from '../src/db.ts';
import { handler } from '../src/lambda.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent, userEvent } from './fixtures/events.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const CONTEXT = { awsRequestId: 'req-1', functionName: 'AppFn' };
const JSON_TYPE = { 'content-type': 'application/json; charset=utf-8' };

test('HT2 an AppError becomes its 4xx body', async () => {
  const r = await handler(appEvent('POST /api/app/signin', '{"email":"Test.User@Example.com"}'), CONTEXT);
  assert.deepEqual(r, {
    statusCode: 404,
    headers: JSON_TYPE,
    body: '{"code":"NO_SUCH_ID","message":"No account with this email"}',
  });
});

test('HT3 a crash becomes a 500 that hides the error text', async () => {
  fake.answer = () => ({ Item: { userId: 'u_00000000000000a4', name: 'x', flat: 'D-100' } });
  const r = await handler(userEvent('GET /api/app/me', undefined, 'u_00000000000000a4'), CONTEXT);
  assert.deepEqual(r, { statusCode: 500, headers: JSON_TYPE, body: '{"message":"Something went wrong"}' });
});

test('HT4 a success passes through unchanged', async () => {
  fake.answer = () => ({ Item: { userId: 'u_7c1e4a9b2d5f8036', name: 'Test User', flat: 'D-374' } });
  const r = await handler(appEvent('POST /api/app/signin', '{"email":"test.user@example.com"}'), CONTEXT);
  assert.equal(r.statusCode, 200);
});

test('HT5 the handler never writes to stdout or stderr', async (t) => {
  const out = t.mock.method(process.stdout, 'write', () => true);
  const err = t.mock.method(process.stderr, 'write', () => true);
  await handler(appEvent('POST /api/app/signin', '{bad'), CONTEXT);
  await handler(userEvent('GET /api/app/me', undefined), CONTEXT);
  assert.equal(out.mock.callCount(), 0);
  assert.equal(err.mock.callCount(), 0);
});
