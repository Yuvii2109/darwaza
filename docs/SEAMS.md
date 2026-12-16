# Extension points

Darwaza is written so a host can deploy it, wrap it, instrument it, or embed its web app without editing its source. Treat everything below as a stable interface; anything not listed here is internal.

## API (`@darwaza/api`)

| Export | From | Contract |
|---|---|---|
| `app` | `src/router.ts` (also `@darwaza/api`) | `(event: HttpApiEvent) => Promise<HttpResult>`. Dispatches on `event.routeKey`; an unknown key throws `AppError('NOT_FOUND', 404)`. 4xx answers are **thrown** as `AppError`; anything else (a crash) escapes unchanged. It never catches, logs or adds headers. |
| `handler` | `src/lambda.ts` (`@darwaza/api/lambda`) | The plain Lambda entry: `AppError` → `{ code, message }` with its status; anything else → 500 `{ "message": "Something went wrong" }`. Never throws; writes nothing to stdout or stderr. A host may replace it with its own wrapper around `app`. |
| `ddb`, `doc`, `tableName` | `src/db.ts` (`@darwaza/api/db`) | `ddb` is the one `DynamoDBClient`, created at load with an empty config. `doc = DynamoDBDocument.from(ddb)` shares `ddb`'s middleware stack, so middleware added to `ddb` sees every call, as plain JS when added before serialization. `tableName('AppTable')` reads `APP_TABLE` at call time (default `'AppTable'`). |
| `AppError`, `isAppError` | `src/errors.ts` | `name === 'AppError'` (set explicitly), `code` (an `ErrorCode`), `status` (400–499), `message === ERROR_MESSAGES[code]`. No other fields, and never a request value. `isAppError` is structural, so an error from another copy of the class still matches. |
| route functions | `signUp`, `signIn`, `getMe`, `getGuestPass`, `payDues`, `preapproveGuest` | Each is `(event) => Promise<HttpResult>` and may throw `AppError`. The six names are unique. |
| constants | `src/constants.ts` (`@darwaza/api/constants`, no imports, browser-safe) | `HEADER_USER`, `SESSION_STORAGE_KEY`, `ERROR_MESSAGES` (with the `ErrorCode` type), `CRASH_MESSAGE`, `ROUTE_KEYS` (`DarwazaRouteKey`), `DUES_HEADS` (`DuesHead`), `GUEST_WHEN` (`GuestWhen`), `USER_ID_RE`, `PASS_ID_RE`, `PAY_ID_RE`, `EMAIL_RE`, `PHONE_RE`, `ACCOUNT_TTL_SECONDS`, `SOCIETY_TZ_DEFAULT`, `DEMO_IMPORTED_USER_ID`, `BODY_MAX_BYTES`. |
| ids | `src/ids.ts` (`@darwaza/api/ids`) | `randomHex(bytes)` (lowercase hex from `crypto.getRandomValues`, never all zeros), `newUserId()` (`u_` + 16 hex), `newPassId()` (`p_` + 16 hex), `newPayId()` (`pay_` + 16 hex), `flatOf(userId)` (`D-100` to `D-999`, from the first four hex digits after `u_`). |
| `isDisposableDomain` | `src/disposable.ts` (`@darwaza/api/disposable`) | The exact predicate `signUp` uses: is this lowercase domain on the pinned `disposable-email-domains` 1.0.62 list? |
| `SEED_ITEMS` | `src/seed.ts` (`@darwaza/api/seed`) | The two fictional `PROFILE` items for a fresh table (one imported resident with no `vehicles`, one with a car). |

### Rules the API keeps (so calls can be recorded and replayed)

1. **Data access:** only `doc.get` (GetItem) and `doc.put` (PutItem, with no condition or exactly `attribute_not_exists(pk)`). No Query, Scan, UpdateItem, DeleteItem, batch or transaction calls.
2. **Time:** `createdAt` and `expiresAt` come from `event.requestContext.timeEpoch`. The only wall-clock read is `new Date()` in `preapproveGuest` (bug #3). The time zone is never read from the environment.
3. **State:** no module-level state except the SDK clients and constant tables.
4. **Environment:** `process.env` is read only in `src/db.ts` (`APP_TABLE`).
5. **Output:** no `console.*`, no stdout or stderr writes, no logging of request values anywhere.
6. **Headers:** reads `x-darwaza-user` and nothing else; never reads cookies. Responses set only `content-type`; the `headers` object is a plain object a wrapper may extend.
7. **Randomness:** ids come only from `randomHex`, which reads `globalThis.crypto.getRandomValues`. Nothing calls `Math.random` or `crypto.randomUUID`.
8. **Source facts:** all code the Lambda runs is under `apps/darwaza-api/src/` (`local/` is the dev server only). The `NO_SUCH_ID` throw is on line 14 of `src/auth/signin.ts`, and the test `DZ9` pins it.

### Data (`AppTable`)

| Item | `pk` | `sk` | Attributes |
|---|---|---|---|
| account | `ACCT#<email.trim().toLowerCase()>` | `ACCOUNT` | `userId`, `name`, `flat`, `createdAt`, `expiresAt` |
| profile | `USER#<userId>` | `PROFILE` | `userId`, `name`, `flat`, `vehicles` (absent for imported residents), `phone` and `importedFrom` (imported only), `createdAt`, `expiresAt` (absent for seeded residents) |
| payment | `USER#<userId>` | `PAY#<payId>` | `payId`, `userId`, `head`, `amountPaise`, `createdAt`, `expiresAt` |
| guest pass | `PASS#<passId>` | `PASS` | `passId`, `userId`, `flat`, `guestName`, `phone`, `when`, `validOn`, `createdAt`, `expiresAt` |

`expiresAt` is in epoch seconds: the request instant plus one day.

## Web app (`@darwaza/web`)

| Export | Contract |
|---|---|
| `@darwaza/web/app` | `App`, a React 19 component with three optional props. `landingExtra` is rendered at the bottom of the landing screen. `signedInExtra` is rendered at the bottom of the four signed-in screens (Home, Pay dues, Pre-approve, Guest pass), never on their signed-out view. A signed-in screen is keyed by its path and the user id, so when the user changes it starts afresh (Home loads `/me` again), and a guest pass created in the tab is shown only to the user who created it. `notFound` decides what a hash that matches no route shows: left out, the header plus "Page not found." and a "Go to the start" link; `null`, nothing at all, and the hash is left alone, so a host page can own other hashes; any other node, that node in place of the whole app. `App` imports its own stylesheet, and every rule in it is scoped under `.darwaza`. It renders no `<html>`/`<body>` rules; those live in `src/page.css`, which only the standalone entry (`src/main.tsx`) loads. |
| `@darwaza/web/routes` | `DARWAZA_ROUTES` (the seven `{ path, screen }` hash routes), `DARWAZA_ROUTE_PATHS`, `hashPath(hash)` (`''`, `'#'` and `'#/'` are all `'/'`), and `matchRoute(hash)` → `{ screen, params }` or `null`. |
| `@darwaza/web/session` | The signed-in user id lives in `sessionStorage` under `darwaza.userId` (`SESSION_STORAGE_KEY`). `getUserId()` reads storage on every call and returns `null` for a missing or malformed id or a storage that throws. `setUserId(id)` ignores anything that isn't a valid id. `subscribeSession(listener)` calls the listener after `setUserId` or `clearUserId` changes the id and returns an unsubscribe function; it is shaped for `useSyncExternalStore`. A write made straight to `sessionStorage` notifies nobody, but `App` re-reads the id on its next render, for example on the next hash change. |
| `@darwaza/web/api` | One typed function per route (`signUp`, `signIn`, `getMe`, `getGuestPass`, `payDues`, `preapproveGuest`), each resolving to `{ ok: true, status, data }` or `{ ok: false, status, error: { code, message } }` and never rejecting. Requests go to the relative `/api/app/...` paths, and `globalThis.fetch` is looked up on every call, so a fetch wrapped after load is used. `setApiObserver(fn)` (or `null` to remove it) is called once per parsed response with `{ method, route, status, code, headers }`; it sees no request or response bodies, and an observer that throws or rejects is ignored. A screen shows `messageOf(error)`: our fixed text for a known code, never a server text it doesn't know. |
| `@darwaza/web/styles.css` | The app's stylesheet on its own, for a host that bundles CSS separately. |

### Markers the web app keeps

- Every link, button, input and select has a `data-testid` and an `aria-label` equal to its visible text or label. Inputs also carry `name`, `type`, `autocomplete` and `inputmode` where they apply.
- The test ids are: `landing-signin`, `landing-signup`, `signup-name`, `signup-email`, `signup-submit`, `signin-email`, `signin-submit`, `form-error`, `app-brand`, `home-dues`, `home-guest`, `home-signout`, `home-signin`, `back-home`, `dues-head`, `dues-amount`, `dues-submit`, `dues-paid`, `guest-name`, `guest-phone`, `guest-when`, `guest-submit`, `pass-valid-on`, `pass-show`, `pass-token`, `notfound-start`.
- Errors are shown with `role="alert"`. Pay dues and Guest pass each keep one `role="status"` `aria-live="polite"` region on the page at all times, and the receipt or token appears inside it.
- The app reads no environment and no cookies, writes nothing to the console, and calls only the six API routes.

## Local API (`apps/darwaza-api/local/`)

`npm run local` serves the real `handler` on `http://127.0.0.1:8780` (`DARWAZA_LOCAL_PORT` overrides the port), using an in-memory table that starts with `SEED_ITEMS`. The server answers three cases itself, without calling the handler: a body over 1 MiB (413), a path that matches no route (404 `{ "message": "Not Found" }`), and a request it can't turn into an event (400). Besides its startup line it prints one line per request (`METHOD path -> status`), never a body or header.

| Export | Contract |
|---|---|
| `@darwaza/api/local/http-adapter` | `matchRoute(method, path)` returns `{ routeKey, pathParameters? }` or `null`. `toEvent(method, url, headers, body, timeEpoch, requestId)` builds the payload 2.0 event (lowercased header names, repeated headers joined with commas, `rawPath`, `rawQueryString`, the body as text and omitted when empty, `isBase64Encoded: false`), or returns `null` when no route matches. A path segment that isn't valid percent-encoding is passed through as typed. |
| `@darwaza/api/local/memory-table` | `attachMemoryTable(client, seed?)` adds one middleware to `client.middlewareStack` at step `initialize`, priority `low`, named `localMemoryTable`. It answers `GetItem` and `PutItem` (honouring `attribute_not_exists(pk)` with a `ConditionalCheckFailedException`) from memory and throws on any other operation. It never calls `next`, so the serialize, build, finalize and deserialize steps never run: a host's middleware that must see these calls belongs at `initialize` with priority `normal` or `high`. Because it is added to `ddb`, it also serves every `doc` call. Each item and key passes through `marshallRoundTrip(value)`, which runs the same util-dynamodb `marshall` and `unmarshall` calls lib-dynamodb makes (with its default options) and drops top-level `undefined` and function attributes as it does. So the local table stores and returns what a real put and get would, and it throws lib-dynamodb's own error for anything lib-dynamodb refuses (NaN, Infinity, unsafe integers, Dates and other class instances, empty sets, `undefined` inside a list or map). It speaks the document-client shape only: plain values, not `AttributeValue`s. |
