import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { USER_ID_RE } from '../src/constants.ts';
import { doc } from '../src/db.ts';
import { flatOf } from '../src/ids.ts';
import { app } from '../src/router.ts';
import { attachFakeDynamo, conditionalCheckFailed } from './fixtures/fake-dynamo.ts';
import { appEvent } from './fixtures/events.ts';
import { rejectsWithAppError } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const signup = (body: string) => app(appEvent('POST /api/app/signup', body));
const KIRAN = '{"email":"kiran.rao@example.com","name":"Kiran Rao"}';

test('DZ1 sign-up writes the account then the profile, and answers 201', async () => {
  const r = await signup(KIRAN);
  assert.equal(r.statusCode, 201);
  const body = JSON.parse(r.body) as { userId: string; name: string; flat: string };
  assert.match(body.userId, USER_ID_RE);
  assert.equal(body.name, 'Kiran Rao');
  assert.equal(body.flat, flatOf(body.userId));
  const { userId, flat } = body;
  assert.equal(fake.calls.length, 2);
  assert.equal(fake.calls[0]?.op, 'PutItem');
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Item: {
      pk: 'ACCT#kiran.rao@example.com',
      sk: 'ACCOUNT',
      userId,
      name: 'Kiran Rao',
      flat,
      createdAt: '2026-12-17T14:30:00.000Z',
      expiresAt: 1797604200,
    },
    ConditionExpression: 'attribute_not_exists(pk)',
  });
  assert.equal(fake.calls[1]?.op, 'PutItem');
  assert.deepEqual(fake.calls[1]?.input, {
    TableName: 'AppTable',
    Item: {
      pk: 'USER#' + userId,
      sk: 'PROFILE',
      userId,
      name: 'Kiran Rao',
      flat,
      vehicles: [],
      createdAt: '2026-12-17T14:30:00.000Z',
      expiresAt: 1797604200,
    },
  });
});

test('DZ2 sign-up stores the email trimmed and lowercased', async () => {
  await signup('{"email":"Kiran.Rao@Example.com ","name":"Kiran Rao"}');
  const item = fake.calls[0]?.input.Item as { pk: string };
  assert.equal(item.pk, 'ACCT#kiran.rao@example.com');
});

test('DZ3 an existing account is ALREADY_REGISTERED 409 and the profile is not written', async () => {
  fake.answer = () => {
    throw conditionalCheckFailed();
  };
  await rejectsWithAppError(signup(KIRAN), 'ALREADY_REGISTERED', 409);
  assert.equal(fake.calls.length, 1);
});

test('DZ3b any other database error escapes unchanged', async () => {
  fake.answer = () => {
    throw new RangeError('boom');
  };
  await assert.rejects(signup(KIRAN), RangeError);
});

test('DZ4 a bad email is BAD_EMAIL 400 with no database call', async () => {
  await rejectsWithAppError(signup('{"email":"not-an-email","name":"Kiran Rao"}'), 'BAD_EMAIL', 400);
  assert.equal(fake.calls.length, 0);
});

test('DZ5 the name is 1 to 60 code points after trimming', async () => {
  await rejectsWithAppError(signup('{"email":"kiran.rao@example.com","name":"   "}'), 'BAD_NAME', 400);
  const long = JSON.stringify({ email: 'kiran.rao@example.com', name: 'a'.repeat(61) });
  await rejectsWithAppError(signup(long), 'BAD_NAME', 400);
  const max = JSON.stringify({ email: 'kiran.rao@example.com', name: 'a'.repeat(60) });
  assert.equal((await signup(max)).statusCode, 201);
});

test('DZ5b the stored name is trimmed', async () => {
  const r = await signup('{"email":"kiran.rao@example.com","name":"  Kiran Rao "}');
  assert.equal((JSON.parse(r.body) as { name: string }).name, 'Kiran Rao');
});

test('DZ6b check order: BAD_EMAIL before BAD_NAME before DISPOSABLE_EMAIL', async () => {
  await rejectsWithAppError(signup('{"email":"bad","name":"   "}'), 'BAD_EMAIL', 400);
  await rejectsWithAppError(signup('{"email":"someone@mailinator.com","name":"   "}'), 'BAD_NAME', 400);
  await rejectsWithAppError(app(appEvent('POST /api/app/signup', undefined)), 'BAD_EMAIL', 400);
  assert.equal(fake.calls.length, 0);
});

test('DZ6 a body that is not JSON is BAD_JSON 400', async () => {
  await rejectsWithAppError(signup('{bad'), 'BAD_JSON', 400);
});

test('DZ15 a disposable domain is DISPOSABLE_EMAIL 400 with no database call', async () => {
  await rejectsWithAppError(signup('{"email":"someone@mailinator.com","name":"Some One"}'), 'DISPOSABLE_EMAIL', 400);
  assert.equal(fake.calls.length, 0);
});

test('DZ16 the disposable check uses the trimmed, lowercased domain', async () => {
  await rejectsWithAppError(signup('{"email":" Someone@Mailinator.com","name":"Some One"}'), 'DISPOSABLE_EMAIL', 400);
});

test('DZ17 a normal domain still signs up', async () => {
  assert.equal((await signup(KIRAN)).statusCode, 201);
});
