import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { doc } from '../src/db.ts';
import { app } from '../src/router.ts';
import { SEED_ITEMS } from '../src/seed.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent, userEvent } from './fixtures/events.ts';
import { rejectsWithAppError, rejectsWithName } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
  fake.answer = () => ({});
});

const PROFILE = {
  pk: 'USER#u_7c1e4a9b2d5f8036',
  sk: 'PROFILE',
  userId: 'u_7c1e4a9b2d5f8036',
  name: 'Test User',
  flat: 'D-374',
  vehicles: [] as { type: string; slot: string; note?: string }[],
  createdAt: '2026-12-17T14:30:00.000Z',
  expiresAt: 1797604200,
};

test('ME1 the profile of the signed-in user', async () => {
  fake.answer = () => ({ Item: PROFILE });
  const r = await app(userEvent('GET /api/app/me', undefined));
  assert.equal(r.statusCode, 200);
  assert.equal(r.body, '{"userId":"u_7c1e4a9b2d5f8036","name":"Test User","flat":"D-374","vehicles":[]}');
  assert.equal(fake.calls[0]?.op, 'GetItem');
  assert.deepEqual(fake.calls[0]?.input, {
    TableName: 'AppTable',
    Key: { pk: 'USER#u_7c1e4a9b2d5f8036', sk: 'PROFILE' },
  });
});

test('ME2 each vehicle is reduced to type and slot', async () => {
  fake.answer = () => ({ Item: { ...PROFILE, vehicles: [{ type: 'car', slot: 'B-12', note: 'x' }] } });
  const r = await app(userEvent('GET /api/app/me', undefined));
  assert.deepEqual((JSON.parse(r.body) as { vehicles: unknown }).vehicles, [{ type: 'car', slot: 'B-12' }]);
});

test('ME3 no session header is NO_SESSION 401 with no database call', async () => {
  await rejectsWithAppError(app(appEvent('GET /api/app/me', undefined)), 'NO_SESSION', 401);
  assert.equal(fake.calls.length, 0);
});

test('ME4 no profile is NO_SESSION 401', async () => {
  await rejectsWithAppError(app(userEvent('GET /api/app/me', undefined)), 'NO_SESSION', 401);
});

test('ME5 an imported resident without vehicles crashes with a TypeError', async () => {
  fake.answer = () => ({ Item: SEED_ITEMS[0] });
  await rejectsWithName(app(userEvent('GET /api/app/me', undefined, 'u_00000000000000a4')), 'TypeError');
});
