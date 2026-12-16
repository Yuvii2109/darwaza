import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flatText, vehicleText, welcomeText } from '../src/copy.ts';

// Rows WT1 to WT4: the Home heading for a resident's name.
const WT_ROWS: readonly (readonly [string, string, string])[] = [
  ['WT1', 'Kiran Rao', 'Welcome, Kiran'],
  ['WT2', 'सुनीता देवी', 'Welcome, सुनीता'],
  ['WT3', '  Asha  ', 'Welcome, Asha'],
  ['WT4', '', 'Welcome'],
];

for (const [id, name, expected] of WT_ROWS) {
  test(`${id}: welcomeText(${JSON.stringify(name)})`, () => {
    assert.equal(welcomeText(name), expected);
  });
}

test('welcomeText: a name of only spaces, or split by tabs and newlines', () => {
  assert.equal(welcomeText('   '), 'Welcome');
  assert.equal(welcomeText('Asha\tDevi'), 'Welcome, Asha');
  assert.equal(welcomeText('\nKiran\nRao'), 'Welcome, Kiran');
});

test('flatText: "Flat " and the flat as given', () => {
  assert.equal(flatText('D-449'), 'Flat D-449');
  assert.equal(flatText('A-1'), 'Flat A-1');
  assert.equal(flatText(''), 'Flat ');
});

test('vehicleText: "<type>, slot <slot>"', () => {
  assert.equal(vehicleText('car', 'B-12'), 'car, slot B-12');
  assert.equal(vehicleText('scooter', 'S-3'), 'scooter, slot S-3');
});
