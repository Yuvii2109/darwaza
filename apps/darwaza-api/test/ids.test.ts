import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PASS_ID_RE, PAY_ID_RE, USER_ID_RE } from '../src/constants.ts';
import { flatOf, newPassId, newPayId, newUserId, randomHex } from '../src/ids.ts';

test('DZ12 flatOf maps the first four hex digits to D-100..D-999', () => {
  assert.equal(flatOf('u_7c1e4a9b2d5f8036'), 'D-374');
  assert.equal(flatOf('u_00000000000000a4'), 'D-100');
  assert.equal(flatOf('u_2b8d4f6a1c3e5079'), 'D-449');
});

test('DZ13 new ids match their patterns', () => {
  for (let i = 0; i < 20; i++) {
    assert.match(newUserId(), USER_ID_RE);
    assert.match(newPassId(), PASS_ID_RE);
    assert.match(newPayId(), PAY_ID_RE);
  }
});

test('randomHex gives 2n lowercase hex characters, never all zeros', () => {
  const hex = randomHex(16);
  assert.match(hex, /^[0-9a-f]{32}$/);
  assert.match(hex, /[^0]/);
});
