import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAmountInput, paidText } from '../src/dues.ts';

// Rows FA1 to FA11: input typed in the amount box, and what the box shows.
const FA_ROWS: readonly (readonly [string, string, string])[] = [
  ['FA1', '100000', '1,00,000'],
  ['FA2', '1,00,000', '1,00,000'],
  ['FA3', '1234567', '12,34,567'],
  ['FA4', '', ''],
  ['FA4', 'abc', ''],
  ['FA5', '0', '0'],
  ['FA5', '00', '0'],
  ['FA5', '007', '7'],
  ['FA6', '1000.5', '1,000.5'],
  ['FA6', '1000.567', '1,000.56'],
  ['FA7', '.5', '0.5'],
  ['FA7', '100.', '100.'],
  ['FA8', '12a3', '123'],
  ['FA8', '₹500', '500'],
  ['FA8', '1 00 000', '1,00,000'],
  ['FA9', '1.2.3', '1.23'],
  ['FA10', '1234567890', '12,34,56,789'],
  ['FA11', '721,794', '7,21,794'],
];

for (const [id, input, expected] of FA_ROWS) {
  test(`${id}: formatAmountInput(${JSON.stringify(input)})`, () => {
    assert.equal(formatAmountInput(input), expected);
  });
}

test('formatting twice changes nothing (the box re-formats its own text)', () => {
  for (const [, input] of FA_ROWS) {
    const once = formatAmountInput(input);
    assert.equal(formatAmountInput(once), once, input);
  }
});

test('PT1: paidText', () => {
  assert.equal(paidText(100), 'Payment saved: ₹1');
  assert.equal(paidText(10000000), 'Payment saved: ₹1,00,000');
  assert.equal(paidText(12345), 'Payment saved: ₹123.45');
});
