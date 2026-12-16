import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocument } from '@aws-sdk/lib-dynamodb';
import { matchRoute, toEvent } from '../local/http-adapter.ts';
import { attachMemoryTable, marshallRoundTrip, type MemoryTable } from '../local/memory-table.ts';
import { SEED_ITEMS } from '../src/seed.ts';

const base = new DynamoDBClient({});
const db = DynamoDBDocument.from(base);
let table: MemoryTable;
const seeded = attachMemoryTable(base, SEED_ITEMS);
beforeEach(() => {
  table = seeded;
});

test('LC1 matchRoute finds each route and its path parameter', () => {
  assert.deepEqual(matchRoute('POST', '/api/app/signin'), { routeKey: 'POST /api/app/signin' });
  assert.deepEqual(matchRoute('GET', '/api/app/guests/p_0123456789abcdef/pass'), {
    routeKey: 'GET /api/app/guests/{id}/pass',
    pathParameters: { id: 'p_0123456789abcdef' },
  });
  assert.equal(matchRoute('GET', '/api/app/signin'), null);
  assert.equal(matchRoute('GET', '/api/app/guests//pass'), null);
  assert.equal(matchRoute('GET', '/'), null);
});

test('LC2 toEvent lowercases headers and keeps the body text', () => {
  const event = toEvent('POST', '/api/app/signin?x=1', { 'Content-Type': 'application/json', 'X-Darwaza-User': 'u_1' }, '{"a":1}', 5, 'r1');
  assert.ok(event);
  assert.equal(event.rawQueryString, 'x=1');
  assert.deepEqual(event.headers, { 'content-type': 'application/json', 'x-darwaza-user': 'u_1' });
  assert.equal(event.body, '{"a":1}');
  assert.equal(event.requestContext.timeEpoch, 5);
  assert.equal(toEvent('GET', '/nope', {}, '', 5, 'r1'), null);
});

test('LC3 the memory table starts with the seed and answers GetItem', async () => {
  assert.equal(table.items.size, 2);
  const out = await db.get({ TableName: 'AppTable', Key: { pk: 'USER#u_00000000000000a1', sk: 'PROFILE' } });
  assert.deepEqual(out.Item, SEED_ITEMS[1]);
  const miss = await db.get({ TableName: 'AppTable', Key: { pk: 'USER#nobody', sk: 'PROFILE' } });
  assert.equal(miss.Item, undefined);
});

test('LC4 PutItem with attribute_not_exists(pk) fails the second time', async () => {
  const put = () =>
    db.put({ TableName: 'AppTable', Item: { pk: 'ACCT#a@example.com', sk: 'ACCOUNT' }, ConditionExpression: 'attribute_not_exists(pk)' });
  await put();
  await assert.rejects(put(), (err: unknown) => err instanceof Error && err.name === 'ConditionalCheckFailedException');
});

test('LC6 a malformed escape in the pass id never throws; the route then answers BAD_ID', () => {
  assert.deepEqual(matchRoute('GET', '/api/app/guests/%/pass'), {
    routeKey: 'GET /api/app/guests/{id}/pass',
    pathParameters: { id: '%' },
  });
  assert.doesNotThrow(() => toEvent('GET', '/api/app/guests/%E0%A4/pass', {}, '', 5, 'r1'));
});

test('LC7 values lib-dynamodb refuses fail locally too, with its own messages', async () => {
  const cases: [unknown, RegExp][] = [
    [Infinity, /Special numeric value Infinity is not allowed/],
    [NaN, /Special numeric value NaN is not allowed/],
    [1e22, /greater than Number\.MAX_SAFE_INTEGER/],
    [-1e22, /lesser than Number\.MIN_SAFE_INTEGER/],
    [new Date(0), /Unsupported type passed/],
    [new Set(), /Pass a non-empty set/],
    [new (class Point { x = 1; })(), /Unsupported type passed/],
    [[1, undefined], /removeUndefinedValues/],
    [{ a: undefined }, /removeUndefinedValues/],
  ];
  for (const [bad, message] of cases) {
    await assert.rejects(db.put({ TableName: 'AppTable', Item: { pk: 'X#1', sk: 'Y', n: bad } }), message);
  }
  assert.equal(table.items.has('X#1\u0000Y'), false);
});

test('LC8 a put keeps what lib-dynamodb keeps: top-level undefined and functions are dropped', async () => {
  await db.put({
    TableName: 'AppTable',
    Item: { pk: 'X#2', sk: 'Y', gone: undefined, fn: () => 1, m: { f: () => 1, s: 'x' }, set: new Set(['a']), n: 1.5, z: null },
  });
  const out = await db.get({ TableName: 'AppTable', Key: { pk: 'X#2', sk: 'Y' } });
  assert.deepEqual(out.Item, { pk: 'X#2', sk: 'Y', m: { s: 'x' }, set: new Set(['a']), n: 1.5, z: null });
  assert.deepEqual(marshallRoundTrip({ pk: 'a', big: 10n }), { pk: 'a', big: 10 });
});

test('LC5 other operations fail loudly', async () => {
  await assert.rejects(db.scan({ TableName: 'AppTable' }), /unsupported operation Scan/);
});
