// Local development only: turns a node:http request into an API Gateway HTTP API (v2) event.
import { ROUTE_KEYS } from '../src/constants.ts';
import type { HttpApiEvent } from '../src/types.ts';

/** The route key and path parameters for a method and path, or null when no route matches. */
export function matchRoute(method: string, path: string): { routeKey: string; pathParameters?: Record<string, string> } | null {
  for (const routeKey of ROUTE_KEYS) {
    const [routeMethod = '', template = ''] = routeKey.split(' ');
    if (routeMethod !== method) continue;
    const want = template.split('/');
    const got = path.split('/');
    if (want.length !== got.length) continue;
    const params: Record<string, string> = {};
    const ok = want.every((part, i) => {
      const value = got[i] ?? '';
      const name = /^\{(\w+)\}$/.exec(part)?.[1];
      if (name === undefined) return part === value;
      if (value === '') return false;
      params[name] = safeDecode(value);
      return true;
    });
    if (ok) return Object.keys(params).length > 0 ? { routeKey, pathParameters: params } : { routeKey };
  }
  return null;
}

/** decodeURIComponent, but a malformed escape such as "%" or "%E0%A4" keeps the raw text instead of throwing. */
function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** The v2 event API Gateway would send for this request. Header names are lowercased. */
export function toEvent(
  method: string,
  url: string,
  headers: Record<string, string | string[] | undefined>,
  body: string,
  timeEpoch: number,
  requestId: string,
): HttpApiEvent | null {
  const [path = '', query = ''] = url.split('?');
  const match = matchRoute(method, path);
  if (match === null) return null;
  const lower: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined) lower[name.toLowerCase()] = Array.isArray(value) ? value.join(',') : value;
  }
  return {
    version: '2.0',
    routeKey: match.routeKey,
    rawPath: path,
    rawQueryString: query,
    headers: lower,
    ...(match.pathParameters ? { pathParameters: match.pathParameters } : {}),
    ...(body === '' ? {} : { body }),
    isBase64Encoded: false,
    requestContext: { routeKey: match.routeKey, requestId, timeEpoch, http: { method, path } },
  };
}
