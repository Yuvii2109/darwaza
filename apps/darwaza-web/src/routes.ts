// Hash routes of the Darwaza app.

export type DarwazaScreen =
  | 'Landing'
  | 'SignUp'
  | 'SignIn'
  | 'Home'
  | 'PayDues'
  | 'PreapproveGuest'
  | 'GuestPass';

export interface DarwazaRoute {
  readonly path: string;
  readonly screen: DarwazaScreen;
}

export const DARWAZA_ROUTES: readonly DarwazaRoute[] = [
  { path: '/', screen: 'Landing' },
  { path: '/signup', screen: 'SignUp' },
  { path: '/signin', screen: 'SignIn' },
  { path: '/home', screen: 'Home' },
  { path: '/dues', screen: 'PayDues' },
  { path: '/guests/new', screen: 'PreapproveGuest' },
  { path: '/guests/:id/pass', screen: 'GuestPass' },
];

export const DARWAZA_ROUTE_PATHS: readonly string[] = DARWAZA_ROUTES.map((route) => route.path);

export interface RouteMatch {
  screen: DarwazaScreen;
  params: Record<string, string>;
}

/** The path part of a location hash: `''`, `'#'` and `'#/'` are all `'/'`. */
export function hashPath(hash: string): string {
  const path = hash.startsWith('#') ? hash.slice(1) : hash;
  return path === '' ? '/' : path;
}

/**
 * Matches a location hash (`#/guests/p_0123456789abcdef/pass`) against DARWAZA_ROUTES.
 * Segments are compared one by one; a `:name` segment takes any non-empty segment,
 * stored in `params` as is (no decoding). First match wins; no match gives null.
 */
export function matchRoute(hash: string): RouteMatch | null {
  const parts = hashPath(hash).split('/');
  for (const route of DARWAZA_ROUTES) {
    const template = route.path.split('/');
    if (template.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const matched = template.every((want, index) => {
      const got = parts[index] ?? '';
      if (!want.startsWith(':')) return want === got;
      if (got === '') return false;
      params[want.slice(1)] = got;
      return true;
    });
    if (matched) return { screen: route.screen, params };
  }
  return null;
}
