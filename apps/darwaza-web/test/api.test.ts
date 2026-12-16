import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getGuestPass,
  getMe,
  messageOf,
  payDues,
  preapproveGuest,
  setApiObserver,
  signIn,
  signUp,
} from '../src/api.ts';
import type { ApiObservation, ApiObserver, ApiResult } from '../src/api.ts';

const USER = 'u_2b8d4f6a1c3e5079';
const PASS = 'p_0123456789abcdef';
const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

interface FetchCall {
  url: string;
  init: RequestInit | undefined;
}

type Respond = (call: FetchCall) => Response | Promise<Response>;

/** Answers every request with a JSON response. */
function json(status: number, body: unknown, headers: Record<string, string> = {}): Respond {
  return () => new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } });
}

/** Answers every request with a raw text body. */
function text(status: number, body: string): Respond {
  return () => new Response(body, { status });
}

/**
 * Runs `fn` with `globalThis.fetch` and `globalThis.sessionStorage` stubbed, then restores both
 * and removes any observer. `userId` null means no session.
 */
async function withStubs(
  respond: Respond,
  userId: string | null,
  fn: (calls: FetchCall[]) => Promise<void>,
): Promise<void> {
  const calls: FetchCall[] = [];
  const savedFetch = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  const savedStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const data = new Map<string, string>(userId === null ? [] : [['darwaza.userId', userId]]);
  const storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
  const stub = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const call = { url, init };
    calls.push(call);
    return respond(call);
  };
  Object.defineProperty(globalThis, 'fetch', { value: stub, configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage, configurable: true, writable: true });
  try {
    await fn(calls);
  } finally {
    setApiObserver(null);
    if (savedFetch === undefined) Reflect.deleteProperty(globalThis, 'fetch');
    else Object.defineProperty(globalThis, 'fetch', savedFetch);
    if (savedStorage === undefined) Reflect.deleteProperty(globalThis, 'sessionStorage');
    else Object.defineProperty(globalThis, 'sessionStorage', savedStorage);
  }
}

function only(calls: FetchCall[]): FetchCall {
  assert.equal(calls.length, 1, 'exactly one fetch call');
  const [call] = calls;
  assert.ok(call !== undefined);
  return call;
}

function headersOf(call: FetchCall): Headers {
  return new Headers(call.init?.headers);
}

function bodyOf(call: FetchCall): string {
  const body = call.init?.body;
  assert.ok(typeof body === 'string', 'the body is a string');
  return body;
}

function errorOf<T>(result: ApiResult<T>): { status: number; code: string; message: string } {
  assert.equal(result.ok, false, 'an error result');
  if (result.ok) throw new Error('unreachable');
  return { status: result.status, code: result.error.code, message: result.error.message };
}

// ---------------------------------------------------------------------------
// Requests

test('signUp: POST /api/app/signup with the JSON body as typed and no session header', async () => {
  const resident = { userId: USER, name: 'Kiran Rao', flat: 'D-449' };
  await withStubs(json(201, resident), USER, async (calls) => {
    const result = await signUp({ email: 'kiran.rao@example.com', name: 'Kiran Rao' });
    assert.deepEqual(result, { ok: true, status: 201, data: resident });
    const call = only(calls);
    assert.equal(call.url, '/api/app/signup');
    assert.equal(call.init?.method, 'POST');
    assert.equal(headersOf(call).get('content-type'), 'application/json');
    assert.equal(headersOf(call).has('x-darwaza-user'), false);
    const body = JSON.parse(bodyOf(call)) as { email: string; name: string };
    assert.deepEqual(body, { email: 'kiran.rao@example.com', name: 'Kiran Rao' });
  });
});

test('signIn: POST /api/app/signin with the email exactly as typed (no trim, no lowercase)', async () => {
  const resident = { userId: USER, name: 'Kiran Rao', flat: 'D-449' };
  await withStubs(json(200, resident), null, async (calls) => {
    const result = await signIn({ email: ' Test.User@Example.com ' });
    assert.deepEqual(result, { ok: true, status: 200, data: resident });
    const call = only(calls);
    assert.equal(call.url, '/api/app/signin');
    assert.equal(call.init?.method, 'POST');
    assert.equal(headersOf(call).get('content-type'), 'application/json');
    assert.equal(headersOf(call).has('x-darwaza-user'), false);
    assert.equal(bodyOf(call), '{"email":" Test.User@Example.com "}');
  });
});

test('getMe: GET /api/app/me with x-darwaza-user and no body', async () => {
  const me = { userId: USER, name: 'Kiran Rao', flat: 'D-449', vehicles: [{ type: 'car', slot: 'B-12' }] };
  await withStubs(json(200, me), USER, async (calls) => {
    const result = await getMe();
    assert.deepEqual(result, { ok: true, status: 200, data: me });
    const call = only(calls);
    assert.equal(call.url, '/api/app/me');
    assert.equal(call.init?.method, 'GET');
    assert.equal(headersOf(call).get('x-darwaza-user'), USER);
    assert.equal(headersOf(call).has('content-type'), false);
    assert.equal(call.init?.body, undefined);
  });
});

test('payDues: POST /api/app/dues/pay with the amount text as shown', async () => {
  const payment = { payId: 'pay_0123456789abcdef', head: 'corpus', amountPaise: 100, createdAt: '2026-12-17T14:30:00.000Z' };
  await withStubs(json(201, payment), USER, async (calls) => {
    const result = await payDues({ head: 'corpus', amount: '1,00,000' });
    assert.deepEqual(result, { ok: true, status: 201, data: payment });
    const call = only(calls);
    assert.equal(call.url, '/api/app/dues/pay');
    assert.equal(call.init?.method, 'POST');
    assert.equal(headersOf(call).get('x-darwaza-user'), USER);
    assert.equal(headersOf(call).get('content-type'), 'application/json');
    assert.equal(bodyOf(call), '{"head":"corpus","amount":"1,00,000"}');
  });
});

test('preapproveGuest: POST /api/app/guests/preapprove with the values as typed', async () => {
  const created = { passId: PASS, guestName: 'Kiran Rao', when: 'tomorrow', validOn: '2026-12-18' };
  await withStubs(json(201, created), USER, async (calls) => {
    const result = await preapproveGuest({ guestName: 'Kiran Rao', phone: '+91 98765 43210', when: 'tomorrow' });
    assert.deepEqual(result, { ok: true, status: 201, data: created });
    const call = only(calls);
    assert.equal(call.url, '/api/app/guests/preapprove');
    assert.equal(call.init?.method, 'POST');
    assert.equal(headersOf(call).get('x-darwaza-user'), USER);
    assert.equal(headersOf(call).get('content-type'), 'application/json');
    const body = JSON.parse(bodyOf(call)) as { guestName: string; phone: string; when: string };
    assert.deepEqual(body, { guestName: 'Kiran Rao', phone: '+91 98765 43210', when: 'tomorrow' });
  });
});

test('getGuestPass: GET /api/app/guests/<id>/pass with x-darwaza-user and no body', async () => {
  const view = {
    passId: PASS,
    guestName: 'José Mañas',
    validOn: '2026-12-18',
    token: 'eyJnIjoiSm9z6SBNYfFhcyIsImYiOiJELTM3NCIsImQiOiIyMDI2LTEyLTE4In0=',
  };
  await withStubs(json(200, view), USER, async (calls) => {
    const result = await getGuestPass(PASS);
    assert.deepEqual(result, { ok: true, status: 200, data: view });
    const call = only(calls);
    assert.equal(call.url, `/api/app/guests/${PASS}/pass`);
    assert.equal(call.init?.method, 'GET');
    assert.equal(headersOf(call).get('x-darwaza-user'), USER);
    assert.equal(call.init?.body, undefined);
  });
});

test('getGuestPass encodes the id as one path segment', async () => {
  await withStubs(json(400, { code: 'BAD_ID', message: 'That id is not valid' }), USER, async (calls) => {
    await getGuestPass('a/b?c');
    assert.equal(only(calls).url, '/api/app/guests/a%2Fb%3Fc/pass');
  });
});

test('NO_SESSION: the four session routes fail without calling fetch when there is no session', async () => {
  await withStubs(json(200, {}), null, async (calls) => {
    let observed = 0;
    setApiObserver(() => {
      observed += 1;
    });
    const results: ApiResult<unknown>[] = [
      await getMe(),
      await payDues({ head: 'corpus', amount: '5' }),
      await preapproveGuest({ guestName: 'Kiran Rao', phone: '+91 98765 43210', when: 'today' }),
      await getGuestPass(PASS),
    ];
    for (const result of results) {
      assert.deepEqual(errorOf(result), { status: 0, code: 'NO_SESSION', message: 'Please sign in again' });
    }
    assert.equal(calls.length, 0);
    assert.equal(observed, 0);
  });
});

test('an invalid stored session counts as no session', async () => {
  await withStubs(json(200, {}), 'Kiran', async (calls) => {
    assert.equal(errorOf(await getMe()).code, 'NO_SESSION');
    assert.equal(calls.length, 0);
  });
});

test('fetch is looked up at call time', async () => {
  await withStubs(json(200, { userId: USER, name: 'A', flat: 'D-1' }), USER, async (first) => {
    await signIn({ email: 'kiran.rao@example.com' });
    assert.equal(first.length, 1);
  });
  await withStubs(json(200, { userId: USER, name: 'B', flat: 'D-2' }), USER, async (second) => {
    const result = await signIn({ email: 'kiran.rao@example.com' });
    assert.equal(second.length, 1);
    assert.ok(result.ok && result.data.name === 'B');
  });
});

// ---------------------------------------------------------------------------
// Error mapping

test('a body with a code gives that code and message', async () => {
  await withStubs(json(404, { code: 'NO_SUCH_ID', message: 'No account with this email' }), null, async () => {
    assert.deepEqual(errorOf(await signIn({ email: 'Test.User@Example.com' })), {
      status: 404,
      code: 'NO_SUCH_ID',
      message: 'No account with this email',
    });
  });
  await withStubs(json(409, { code: 'ALREADY_REGISTERED', message: 'This email is already registered' }), null, async () => {
    assert.deepEqual(errorOf(await signUp({ email: 'kiran.rao@example.com', name: 'Kiran Rao' })), {
      status: 409,
      code: 'ALREADY_REGISTERED',
      message: 'This email is already registered',
    });
  });
});

test('a body with a code but no message gives the code with our own message', async () => {
  await withStubs(json(401, { code: 'NO_SESSION' }), USER, async () => {
    assert.deepEqual(errorOf(await getMe()), { status: 401, code: 'NO_SESSION', message: 'Please sign in again' });
  });
  await withStubs(json(400, { code: 'SOMETHING_NEW' }), USER, async () => {
    assert.deepEqual(errorOf(await getMe()), {
      status: 400,
      code: 'SOMETHING_NEW',
      message: 'Something went wrong. Try again.',
    });
  });
});

test('a 429 with a code keeps the code', async () => {
  await withStubs(json(429, { code: 'SLOW_DOWN', message: 'Slow down' }), USER, async () => {
    assert.deepEqual(errorOf(await getMe()), {
      status: 429,
      code: 'SLOW_DOWN',
      message: 'Slow down',
    });
  });
});

test('our 500 crash body gives CRASH with the message from the body', async () => {
  await withStubs(json(500, { message: 'Something went wrong' }), USER, async () => {
    assert.deepEqual(errorOf(await getMe()), { status: 500, code: 'CRASH', message: 'Something went wrong' });
  });
  await withStubs(json(500, { message: 'Something went wrong', extra: 'x' }), USER, async () => {
    assert.deepEqual(errorOf(await getGuestPass(PASS)), {
      status: 500,
      code: 'CRASH',
      message: 'Something went wrong',
    });
  });
});

test('a 429 without a code (gateway throttle) gives RATE_LIMITED', async () => {
  await withStubs(json(429, { message: 'Too Many Requests' }), USER, async () => {
    assert.deepEqual(errorOf(await payDues({ head: 'corpus', amount: '5' })), {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many requests right now. Try again in a minute.',
    });
  });
  await withStubs(text(429, ''), null, async () => {
    assert.equal(errorOf(await signIn({ email: 'kiran.rao@example.com' })).code, 'RATE_LIMITED');
  });
});

test('any other error body gives HTTP_<status>', async () => {
  const rows: readonly (readonly [Respond, number])[] = [
    [json(500, { message: 'Internal Server Error' }), 500],
    [json(404, { message: 'Not Found' }), 404],
    [json(503, { message: 'Service Unavailable' }), 503],
    [text(503, 'not json'), 503],
    [text(502, ''), 502],
    [json(400, { code: 42, message: 'x' }), 400],
    [json(400, ['NO_SESSION']), 400],
  ];
  for (const [respond, status] of rows) {
    await withStubs(respond, USER, async () => {
      assert.deepEqual(errorOf(await getMe()), {
        status,
        code: `HTTP_${status}`,
        message: 'Something went wrong. Try again.',
      });
    });
  }
});

test('a 2xx whose body is not a JSON object gives HTTP_<status>', async () => {
  for (const body of ['oops', '', 'null', '"text"', '42']) {
    await withStubs(text(200, body), null, async () => {
      assert.deepEqual(errorOf(await signIn({ email: 'kiran.rao@example.com' })), {
        status: 200,
        code: 'HTTP_200',
        message: 'Something went wrong. Try again.',
      });
    });
  }
});

test('a rejected fetch gives NETWORK with status 0', async () => {
  const reject: Respond = () => Promise.reject(new TypeError('Failed to fetch'));
  await withStubs(reject, USER, async () => {
    assert.deepEqual(errorOf(await getMe()), {
      status: 0,
      code: 'NETWORK',
      message: 'Could not reach the server. Try again.',
    });
  });
});

test('a fetch that throws synchronously, or no fetch at all, gives NETWORK', async () => {
  const thrower: Respond = () => {
    throw new TypeError('boom');
  };
  await withStubs(thrower, USER, async () => {
    assert.equal(errorOf(await getMe()).code, 'NETWORK');
  });
  await withStubs(json(200, {}), USER, async () => {
    Reflect.deleteProperty(globalThis, 'fetch');
    assert.equal(errorOf(await payDues({ head: 'corpus', amount: '5' })).code, 'NETWORK');
  });
});

// ---------------------------------------------------------------------------
// Observer

test('the observer is called once per response with method, route, status, code and headers', async () => {
  await withStubs(json(200, { userId: USER, name: 'Kiran Rao', flat: 'D-449', vehicles: [] }, { 'x-extra': 'yes' }), USER, async () => {
    const seen: ApiObservation[] = [];
    setApiObserver((observation) => {
      seen.push(observation);
    });
    const result = await getMe();
    assert.equal(result.ok, true);
    assert.equal(seen.length, 1);
    const [observation] = seen;
    assert.ok(observation !== undefined);
    assert.equal(observation.method, 'GET');
    assert.equal(observation.route, 'GET /api/app/me');
    assert.equal(observation.status, 200);
    assert.equal(observation.code, null);
    assert.ok(observation.headers instanceof Headers);
    assert.equal(observation.headers.get('x-extra'), 'yes');
  });
});

test('the observer gets the error code and the route key with {id}', async () => {
  await withStubs(json(404, { code: 'NO_SUCH_PASS', message: 'No such guest pass' }), USER, async () => {
    const seen: ApiObservation[] = [];
    setApiObserver((observation) => {
      seen.push(observation);
    });
    await getGuestPass(PASS);
    assert.deepEqual(
      seen.map(({ method, route, status, code }) => ({ method, route, status, code })),
      [{ method: 'GET', route: 'GET /api/app/guests/{id}/pass', status: 404, code: 'NO_SUCH_PASS' }],
    );
  });
});

test('the observer sees each route key', async () => {
  await withStubs(json(500, { message: 'Something went wrong' }), USER, async () => {
    const routes: string[] = [];
    const codes: (string | null)[] = [];
    setApiObserver((observation) => {
      routes.push(`${observation.route} ${observation.status}`);
      codes.push(observation.code);
    });
    await signUp({ email: 'kiran.rao@example.com', name: 'Kiran Rao' });
    await signIn({ email: 'kiran.rao@example.com' });
    await getMe();
    await getGuestPass(PASS);
    await payDues({ head: 'corpus', amount: '5' });
    await preapproveGuest({ guestName: 'Kiran Rao', phone: '+91 98765 43210', when: 'today' });
    assert.deepEqual(routes, [
      'POST /api/app/signup 500',
      'POST /api/app/signin 500',
      'GET /api/app/me 500',
      'GET /api/app/guests/{id}/pass 500',
      'POST /api/app/dues/pay 500',
      'POST /api/app/guests/preapprove 500',
    ]);
    assert.deepEqual(codes, ['CRASH', 'CRASH', 'CRASH', 'CRASH', 'CRASH', 'CRASH']);
  });
});

test('the observer is called before the helper returns', async () => {
  await withStubs(json(201, { payId: 'pay_0123456789abcdef', head: 'corpus', amountPaise: 100, createdAt: '2026-12-17T14:30:00.000Z' }), USER, async () => {
    let observed = false;
    setApiObserver(() => {
      observed = true;
    });
    const pending = payDues({ head: 'corpus', amount: '1,00,000' });
    assert.equal(observed, false);
    await pending;
    assert.equal(observed, true);
  });
});

test('an observer that throws (or rejects) does not change the result', async () => {
  const resident = { userId: USER, name: 'Kiran Rao', flat: 'D-449' };
  await withStubs(json(200, resident), null, async () => {
    setApiObserver(() => {
      throw new Error('observer broke');
    });
    assert.deepEqual(await signIn({ email: 'kiran.rao@example.com' }), { ok: true, status: 200, data: resident });
  });
  await withStubs(json(404, { code: 'NO_SUCH_ID', message: 'No account with this email' }), null, async () => {
    // An async observer typed loosely by a caller: its rejection must not become an unhandled rejection.
    const rejecting = (() => Promise.reject(new Error('async observer broke'))) as unknown as ApiObserver;
    setApiObserver(rejecting);
    assert.equal(errorOf(await signIn({ email: 'kiran.rao@example.com' })).code, 'NO_SUCH_ID');
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
});

test('no observer call without a response (network failure)', async () => {
  await withStubs(() => Promise.reject(new TypeError('Failed to fetch')), USER, async () => {
    let observed = 0;
    setApiObserver(() => {
      observed += 1;
    });
    await getMe();
    assert.equal(observed, 0);
  });
});

test('setApiObserver(null) removes the observer', async () => {
  await withStubs(json(200, { userId: USER, name: 'Kiran Rao', flat: 'D-449' }), null, async () => {
    let observed = 0;
    setApiObserver(() => {
      observed += 1;
    });
    await signIn({ email: 'kiran.rao@example.com' });
    setApiObserver(null);
    await signIn({ email: 'kiran.rao@example.com' });
    assert.equal(observed, 1);
  });
});

// ---------------------------------------------------------------------------
// messageOf: what a screen shows

test('messageOf: known codes show our own text, never an unknown server text', () => {
  assert.equal(messageOf({ code: 'NO_SUCH_ID', message: 'anything' }), 'No account with this email');
  assert.equal(messageOf({ code: 'NO_SESSION', message: 'Please sign in again' }), 'Please sign in again');
  assert.equal(
    messageOf({ code: 'RATE_LIMITED', message: 'Too many requests right now. Try again in a minute.' }),
    'Too many requests right now. Try again in a minute.',
  );
  assert.equal(messageOf({ code: 'NETWORK', message: 'x' }), 'Could not reach the server. Try again.');
  assert.equal(messageOf({ code: 'CRASH', message: 'Something went wrong' }), 'Something went wrong.');
  assert.equal(messageOf({ code: 'HTTP_503', message: 'x' }), 'Something went wrong. Try again.');
  assert.equal(messageOf({ code: 'SOMETHING_NEW', message: '<b>x</b>' }), 'Something went wrong. Try again.');
});
