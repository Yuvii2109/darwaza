import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DARWAZA_ROUTE_PATHS, DARWAZA_ROUTES, hashPath, matchRoute } from '../src/routes.ts';

test('DARWAZA_ROUTE_PATHS: the seven Darwaza paths in order', () => {
  assert.deepEqual(DARWAZA_ROUTE_PATHS, [
    '/',
    '/signup',
    '/signin',
    '/home',
    '/dues',
    '/guests/new',
    '/guests/:id/pass',
  ]);
});

test('DARWAZA_ROUTES: screen names in order, paths match DARWAZA_ROUTE_PATHS', () => {
  assert.deepEqual(
    DARWAZA_ROUTES.map((route) => route.screen),
    ['Landing', 'SignUp', 'SignIn', 'Home', 'PayDues', 'PreapproveGuest', 'GuestPass'],
  );
  assert.deepEqual(
    DARWAZA_ROUTES.map((route) => route.path),
    DARWAZA_ROUTE_PATHS,
  );
});

test('an empty hash, "#" and "#/" are the landing route', () => {
  for (const hash of ['', '#', '#/']) {
    assert.deepEqual(matchRoute(hash), { screen: 'Landing', params: {} }, hash);
  }
  assert.equal(hashPath(''), '/');
  assert.equal(hashPath('#'), '/');
  assert.equal(hashPath('#/home'), '/home');
});

test('every fixed route matches its screen with no params', () => {
  const rows = [
    ['#/signup', 'SignUp'],
    ['#/signin', 'SignIn'],
    ['#/home', 'Home'],
    ['#/dues', 'PayDues'],
    ['#/guests/new', 'PreapproveGuest'],
  ] as const;
  for (const [hash, screen] of rows) {
    assert.deepEqual(matchRoute(hash), { screen, params: {} }, hash);
  }
});

test('the guest pass route takes the id segment as is', () => {
  assert.deepEqual(matchRoute('#/guests/p_0123456789abcdef/pass'), {
    screen: 'GuestPass',
    params: { id: 'p_0123456789abcdef' },
  });
  assert.deepEqual(matchRoute('#/guests/a%20b/pass'), { screen: 'GuestPass', params: { id: 'a%20b' } });
});

test('a path without the leading "#" matches too', () => {
  assert.deepEqual(matchRoute('/home'), { screen: 'Home', params: {} });
  assert.deepEqual(matchRoute('/'), { screen: 'Landing', params: {} });
});

test('unknown routes give null', () => {
  const unknown = [
    '#/nope',
    '#/signin/',
    '#//',
    '#signin',
    '#/HOME',
    '#/home?x=1',
    '#/guests',
    '#/guests/',
    '#/guests//pass',
    '#/guests/p_0123456789abcdef',
    '#/guests/p_0123456789abcdef/pass/',
    '#/guests/a/b/pass',
    '#/about',
    '#/settings/x',
  ];
  for (const hash of unknown) {
    assert.equal(matchRoute(hash), null, hash);
  }
});
