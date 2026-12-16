import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { PAY_ID_RE } from '../src/constants.ts';
import { doc } from '../src/db.ts';
import { app } from '../src/router.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent, userEvent } from './fixtures/events.ts';
import { rejectsWithAppError } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const ROUTE = 'POST /api/app/dues/pay';
const pay = (body: unknown) => app(userEvent(ROUTE, body));
type Paid = { payId: string; head: string; amountPaise: number; createdAt: string };

test('DU1 a plain amount is stored in paise', async () => {
  const r = await pay({ head: 'corpus', amount: '100000' });
  assert.equal(r.statusCode, 201);
  const body = JSON.parse(r.body) as Paid;
  assert.equal(body.head, 'corpus');
  assert.equal(body.amountPaise, 10000000);
  assert.equal(body.createdAt, '2026-12-17T14:30:00.000Z');
  assert.match(body.payId, PAY_ID_RE);
  assert.equal(fake.calls[0]?.op, 'PutItem');
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Item: {
      pk: 'USER#u_7c1e4a9b2d5f8036',
      sk: 'PAY#' + body.payId,
      payId: body.payId,
      userId: 'u_7c1e4a9b2d5f8036',
      head: 'corpus',
      amountPaise: 10000000,
      createdAt: '2026-12-17T14:30:00.000Z',
      expiresAt: 1797604200,
    },
  });
});

test('DU2 an Indian-grouped amount "1,00,000" is stored as 100 paise (parseFloat stops at the comma)', async () => {
  const r = await pay({ head: 'corpus', amount: '1,00,000' });
  assert.equal(r.statusCode, 201);
  assert.equal((JSON.parse(r.body) as Paid).amountPaise, 100);
});

test('DU3 no session is NO_SESSION 401', async () => {
  const event = appEvent(ROUTE, JSON.stringify({ head: 'corpus', amount: '100000' }));
  await rejectsWithAppError(app(event), 'NO_SESSION', 401);
});

test('DU4 an unknown head is BAD_HEAD 400', async () => {
  await rejectsWithAppError(pay({ head: 'rent', amount: '100' }), 'BAD_HEAD', 400);
});

test('DU5 a rupee sign in front is BAD_AMOUNT 400', async () => {
  await rejectsWithAppError(pay({ head: 'corpus', amount: '₹1,00,000' }), 'BAD_AMOUNT', 400);
});

test('DU6 zero is BAD_AMOUNT 400', async () => {
  await rejectsWithAppError(pay({ head: 'corpus', amount: '0' }), 'BAD_AMOUNT', 400);
});

test('DU7 more than 20 characters is BAD_AMOUNT 400', async () => {
  await rejectsWithAppError(pay({ head: 'corpus', amount: '1'.repeat(21) }), 'BAD_AMOUNT', 400);
});

test('DU9 check order: NO_SESSION, then BAD_JSON, then BAD_HEAD, then BAD_AMOUNT', async () => {
  await rejectsWithAppError(app(appEvent(ROUTE, '{bad')), 'NO_SESSION', 401);
  await rejectsWithAppError(app(appEvent(ROUTE, '{bad', { 'x-darwaza-user': 'u_7c1e4a9b2d5f8036' })), 'BAD_JSON', 400);
  await rejectsWithAppError(pay({ head: 'rent', amount: '0' }), 'BAD_HEAD', 400);
  assert.equal(fake.calls.length, 0);
});

test('DU8 a number instead of a string is BAD_AMOUNT 400', async () => {
  await rejectsWithAppError(pay({ head: 'corpus', amount: 100 }), 'BAD_AMOUNT', 400);
  assert.equal(fake.calls.length, 0);
});
