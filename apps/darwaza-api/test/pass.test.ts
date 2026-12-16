import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { doc } from '../src/db.ts';
import { getGuestPass } from '../src/guests/pass.ts';
import { app } from '../src/router.ts';
import type { HttpApiEvent } from '../src/types.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent, userEvent } from './fixtures/events.ts';
import { rejectsWithAppError, rejectsWithName } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const ROUTE = 'GET /api/app/guests/{id}/pass';
function passEvent(id = 'p_0123456789abcdef', signedIn = true): HttpApiEvent {
  const event = signedIn ? userEvent(ROUTE, undefined) : appEvent(ROUTE, undefined);
  return { ...event, pathParameters: { id } };
}
function PASS(guestName: string, userId = 'u_7c1e4a9b2d5f8036') {
  return {
    Item: {
      pk: 'PASS#p_0123456789abcdef',
      sk: 'PASS',
      passId: 'p_0123456789abcdef',
      userId,
      flat: 'D-374',
      guestName,
      phone: '+91 98765 43210',
      when: 'tomorrow',
      validOn: '2026-12-18',
      createdAt: '2026-12-17T14:30:00.000Z',
    },
  };
}

test('GP1 a Latin-1 guest name gets a pass and token', async () => {
  fake.answer = () => PASS('José Mañas');
  const r = await getGuestPass(passEvent());
  assert.equal(r.statusCode, 200);
  assert.equal(
    r.body,
    '{"passId":"p_0123456789abcdef","guestName":"José Mañas","validOn":"2026-12-18","token":"eyJnIjoiSm9z6SBNYfFhcyIsImYiOiJELTM3NCIsImQiOiIyMDI2LTEyLTE4In0="}',
  );
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Key: { pk: 'PASS#p_0123456789abcdef', sk: 'PASS' },
  });
});

test('GP2 a Devanagari guest name crashes in btoa', async () => {
  fake.answer = () => PASS('सुनीता देवी');
  await rejectsWithName(getGuestPass(passEvent()), 'InvalidCharacterError');
});

test('GP3 the session is checked before the id', async () => {
  await rejectsWithAppError(getGuestPass(passEvent('bad', false)), 'NO_SESSION', 401);
  assert.equal(fake.calls.length, 0);
});

test('GP4 a malformed id is BAD_ID 400 with no database call', async () => {
  await rejectsWithAppError(getGuestPass(passEvent('p_XYZ')), 'BAD_ID', 400);
  await rejectsWithAppError(getGuestPass({ ...userEvent(ROUTE, undefined) }), 'BAD_ID', 400);
  assert.equal(fake.calls.length, 0);
});

test('GP5 no such pass is NO_SUCH_PASS 404', async () => {
  await rejectsWithAppError(getGuestPass(passEvent()), 'NO_SUCH_PASS', 404);
});

test("GP6 another resident's pass is NO_SUCH_PASS 404", async () => {
  fake.answer = () => PASS('José Mañas', 'u_00000000000000a1');
  await rejectsWithAppError(getGuestPass(passEvent()), 'NO_SUCH_PASS', 404);
});

test('GP7 the router sends the pass route to getGuestPass', async () => {
  fake.answer = () => PASS('José Mañas');
  assert.equal((await app(passEvent())).statusCode, 200);
});
