import assert from 'node:assert/strict';
import { beforeEach, test, type TestContext } from 'node:test';
import { PASS_ID_RE } from '../src/constants.ts';
import { doc } from '../src/db.ts';
import { app } from '../src/router.ts';
import type { HttpApiEvent } from '../src/types.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent, userEvent } from './fixtures/events.ts';
import { rejectsWithAppError } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const ROUTE = 'POST /api/app/guests/preapprove';
const G = { guestName: 'Kiran Rao', phone: '+91 98765 43210', when: 'tomorrow' };
type Pass = { passId: string; guestName: string; when: string; validOn: string };

/** The request arrives at instant `t`, and the server clock reads `t` too. */
function at(t: TestContext, epochMs: number, event: HttpApiEvent): HttpApiEvent {
  t.mock.timers.enable({ apis: ['Date'], now: epochMs });
  return { ...event, requestContext: { ...event.requestContext, timeEpoch: epochMs } };
}

test('PG1 at 20:00 IST on Dec 17, "tomorrow" is Dec 18', async (t) => {
  const r = await app(at(t, 1797517800000, userEvent(ROUTE, G)));
  assert.equal(r.statusCode, 201);
  const body = JSON.parse(r.body) as Pass;
  assert.equal(body.validOn, '2026-12-18');
  assert.equal(body.guestName, 'Kiran Rao');
  assert.equal(body.when, 'tomorrow');
  assert.match(body.passId, PASS_ID_RE);
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Item: {
      pk: 'PASS#' + body.passId,
      sk: 'PASS',
      passId: body.passId,
      userId: 'u_7c1e4a9b2d5f8036',
      flat: 'D-374',
      guestName: 'Kiran Rao',
      phone: '+91 98765 43210',
      when: 'tomorrow',
      validOn: '2026-12-18',
      createdAt: '2026-12-17T14:30:00.000Z',
      expiresAt: 1797604200,
    },
  });
});

test('PG2 at 00:40 IST on Dec 18, "tomorrow" is still Dec 18 (the server uses the UTC date)', async (t) => {
  const r = await app(at(t, 1797534600000, userEvent(ROUTE, G)));
  assert.equal(r.statusCode, 201);
  assert.equal((JSON.parse(r.body) as Pass).validOn, '2026-12-18');
});

test('PG2b "today" at 00:40 IST on Dec 18 is Dec 17', async (t) => {
  const r = await app(at(t, 1797534600000, userEvent(ROUTE, { ...G, when: 'today' })));
  assert.equal((JSON.parse(r.body) as Pass).validOn, '2026-12-17');
});

test('PG3 a phone without +91 is BAD_PHONE 400', async () => {
  await rejectsWithAppError(app(userEvent(ROUTE, { ...G, phone: '98765 43210' })), 'BAD_PHONE', 400);
  assert.equal((await app(userEvent(ROUTE, { ...G, phone: '+919876543210' }))).statusCode, 201);
});

test('PG4 an unknown day is BAD_WHEN 400', async () => {
  await rejectsWithAppError(app(userEvent(ROUTE, { ...G, when: 'later' })), 'BAD_WHEN', 400);
});

test('PG5 a blank guest name is BAD_NAME 400', async () => {
  await rejectsWithAppError(app(userEvent(ROUTE, { ...G, guestName: '   ' })), 'BAD_NAME', 400);
});

test('PG7 check order: NO_SESSION, BAD_JSON, BAD_NAME, BAD_PHONE, BAD_WHEN', async () => {
  await rejectsWithAppError(app(appEvent(ROUTE, '{bad')), 'NO_SESSION', 401);
  await rejectsWithAppError(app(appEvent(ROUTE, '{bad', { 'x-darwaza-user': 'u_7c1e4a9b2d5f8036' })), 'BAD_JSON', 400);
  await rejectsWithAppError(app(userEvent(ROUTE, { guestName: ' ', phone: 'x', when: 'x' })), 'BAD_NAME', 400);
  await rejectsWithAppError(app(userEvent(ROUTE, { guestName: 'Kiran Rao', phone: 'x', when: 'x' })), 'BAD_PHONE', 400);
  assert.equal(fake.calls.length, 0);
});

test('PG6 no session is NO_SESSION 401', async () => {
  await rejectsWithAppError(app(appEvent(ROUTE, JSON.stringify(G))), 'NO_SESSION', 401);
  assert.equal(fake.calls.length, 0);
});
