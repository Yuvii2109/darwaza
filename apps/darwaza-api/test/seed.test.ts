import assert from 'node:assert/strict';
import { test } from 'node:test';
import { USER_ID_RE } from '../src/constants.ts';
import { flatOf } from '../src/ids.ts';
import { SEED_ITEMS } from '../src/seed.ts';

test('SD1 two fictional residents, each flat derived from the id', () => {
  assert.equal(SEED_ITEMS.length, 2);
  for (const item of SEED_ITEMS) {
    const userId = item.userId;
    assert.ok(typeof userId === 'string');
    assert.match(userId, USER_ID_RE);
    assert.equal(item.pk, 'USER#' + userId);
    assert.equal(item.sk, 'PROFILE');
    assert.equal(item.flat, flatOf(userId));
    assert.equal('expiresAt' in item, false);
  }
});

test('SD2 the imported resident has no vehicles attribute; the other has one car', () => {
  assert.equal('vehicles' in (SEED_ITEMS[0] ?? {}), false);
  assert.equal(SEED_ITEMS[0]?.importedFrom, 'sheet-2024');
  assert.deepEqual(SEED_ITEMS[1]?.vehicles, [{ type: 'car', slot: 'B-12' }]);
});
