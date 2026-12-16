import type { HttpApiEvent, RouteKey } from '../../src/types.ts';

export const T0 = 1797517800000; // 2026-12-17T14:30:00.000Z (20:00 IST)

/** An HTTP API v2 event for a route key, with a JSON content type and the given body and headers. */
export function appEvent(routeKey: RouteKey, body: string | undefined, headers?: Record<string, string>): HttpApiEvent {
  const [method = '', rawPath = ''] = routeKey.split(' ');
  return {
    version: '2.0',
    routeKey,
    rawPath,
    rawQueryString: '',
    headers: { 'content-type': 'application/json', ...headers },
    body,
    isBase64Encoded: false,
    requestContext: { routeKey, requestId: 'test-1', timeEpoch: T0, http: { method, path: rawPath } },
  };
}

/** The same event as signed-in user `userId`. */
export function userEvent(routeKey: RouteKey, body: unknown, userId = 'u_7c1e4a9b2d5f8036'): HttpApiEvent {
  return appEvent(routeKey, body === undefined ? undefined : JSON.stringify(body), { 'x-darwaza-user': userId });
}
