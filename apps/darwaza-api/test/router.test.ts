import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { ROUTE_KEYS } from '../src/constants.ts';
import { doc } from '../src/db.ts';
import { isAppError } from '../src/errors.ts';
import { app } from '../src/router.ts';
import { attachFakeDynamo } from './fixtures/fake-dynamo.ts';
import { appEvent } from './fixtures/events.ts';
import { rejectsWithAppError } from './fixtures/assert-app-error.ts';

const fake = attachFakeDynamo(doc);
beforeEach(() => {
  fake.calls = [];
});

test('DZ11 an unknown route key is NOT_FOUND 404', async () => {
  await rejectsWithAppError(app(appEvent('GET /api/app/nothing', undefined)), 'NOT_FOUND', 404);
});

test('RT1 inherited object keys are not routes', async () => {
  await rejectsWithAppError(app(appEvent('constructor', undefined)), 'NOT_FOUND', 404);
  await rejectsWithAppError(app(appEvent('toString', undefined)), 'NOT_FOUND', 404);
});

test('RT2 every route key reaches a route (none answers NOT_FOUND)', async () => {
  for (const key of ROUTE_KEYS) {
    const err = await app(appEvent(key, undefined)).then(
      () => null,
      (e: unknown) => e,
    );
    assert.ok(!(isAppError(err) && err.code === 'NOT_FOUND'), key);
  }
});
