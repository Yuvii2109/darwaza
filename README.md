# Darwaza

Darwaza ("gate" in Hindi) is a small housing-society app: residents sign up, sign in, see their flat and parking, pay society dues, and pre-approve guests, who get a gate pass.

It is one AWS Lambda function behind an API Gateway HTTP API, one DynamoDB table, and a Vite + React web app with hash routes.

> **About this repo.** Darwaza was written in December 2026, before Winter Hacks 2026 (Dec 17–20), as the demo target for our team's hackathon project, Bug Time Machine. **It contains no Bug Time Machine code.** All Bug Time Machine code, including the code that connects it to Darwaza, was written during the event, in the Bug Time Machine repo.
>
> **Darwaza has six deliberate bugs.** Each one copies a kind of flaw that real users have reported in public issue trackers. [docs/BUGS.md](docs/BUGS.md) lists each bug, where it is in the code, and the public reports behind it. Please don't "fix" them on `main`. The one-line fix for the sign-in bug lives on the `demo/fixed` branch, which is never merged.

## Run it locally (no AWS needed)

Requires Node.js 24.12 or later (24.x).

```sh
npm ci
npm run local   # terminal 1: the real API on http://127.0.0.1:8780, with an in-memory table
npm run dev     # terminal 2: the web app on http://localhost:5180 (proxies /api to the local API)
```

The local API runs the real Lambda handler over `node:http`. Its in-memory table starts with two fictional residents, and nothing is saved between runs. If port 8780 is taken, run it with `DARWAZA_LOCAL_PORT` set to another port, and start the web app with `DARWAZA_API_URL=http://127.0.0.1:<that port>`.

[docs/BUGS.md](docs/BUGS.md#try-them-locally) shows how to trigger each bug in the running app.

To point the web app at a deployed API instead, set `DARWAZA_API_URL` before starting it: on macOS or Linux run `DARWAZA_API_URL=https://… npm run dev`; on Windows cmd run `set DARWAZA_API_URL=https://…` and then `npm run dev`.

## Check it

```sh
npm run check   # typecheck, lint, and every test (node:test)
npm run build   # production build of the web app in apps/darwaza-web/dist
```

## Layout

| Path | What it is |
|---|---|
| `apps/darwaza-api` (`@darwaza/api`) | The API: router, six routes, DynamoDB access, plain Lambda handler, local dev server (`local/`) |
| `apps/darwaza-web` (`@darwaza/web`) | The web app: screens, hash router, typed API client, session |
| `docs/BUGS.md` | The six deliberate bugs and their real-world sources |
| `docs/SEAMS.md` | Extension points for hosting, embedding and instrumenting Darwaza |

## API

| Route | What it does |
|---|---|
| `POST /api/app/signup` | Create an account: `{ email, name }` → 201 `{ userId, name, flat }` |
| `POST /api/app/signin` | Passwordless sign-in: `{ email }` → 200 `{ userId, name, flat }` |
| `GET /api/app/me` | The resident's profile and parking (`x-darwaza-user` header) |
| `POST /api/app/dues/pay` | Pay `maintenance` or `corpus`: `{ head, amount }` → 201 |
| `POST /api/app/guests/preapprove` | A guest pass for today or tomorrow: `{ guestName, phone, when }` → 201 |
| `GET /api/app/guests/{id}/pass` | One guest pass with its gate token |

Every 4xx body is `{ code, message }`, with one fixed message per code. Every 500 body is `{ "message": "Something went wrong" }`. Error responses never contain exception text or request values, and the API logs nothing.

## What a host must provide to deploy it

- Node.js 24 Lambda (arm64 is fine). The entry point is `handler` from `apps/darwaza-api/src/lambda.ts`, or the raw `app` from `apps/darwaza-api/src/router.ts` wrapped by your own handler.
- A bundle step. The source is TypeScript that Node runs by stripping types, and Lambda won't load a `.ts` entry point, so bundle the handler into one ESM file first, for example with esbuild (`--bundle --platform=node --format=esm --main-fields=module,main`).
- An API Gateway HTTP API (payload format 2.0) with the six route keys above.
- One DynamoDB table: `pk` (S, hash key) and `sk` (S, range key), on-demand billing, TTL on `expiresAt`. Pass its name in `APP_TABLE`. Give the function `dynamodb:GetItem` and `dynamodb:PutItem` on it, and nothing else.
- Optional: `apps/darwaza-api/src/seed.ts` exports the two fictional residents for a fresh table.

## License

MIT. All names, emails and phone numbers in this repo are fictional or reserved example values.
