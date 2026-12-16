// Local development server: the real Darwaza handler over node:http, with an in-memory AppTable.
// Run: npm run local   (then npm run dev in another terminal)
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { ddb } from '../src/db.ts';
import { handler } from '../src/lambda.ts';
import { SEED_ITEMS } from '../src/seed.ts';
import { toEvent } from './http-adapter.ts';
import { attachMemoryTable } from './memory-table.ts';

const HOST = '127.0.0.1';
const PORT = /^\d+$/.test(process.env.DARWAZA_LOCAL_PORT ?? '') ? Number(process.env.DARWAZA_LOCAL_PORT) : 8780;
const MAX_BODY_BYTES = 1_048_576; // API Gateway allows more; the app itself caps bodies at 2,048 bytes

attachMemoryTable(ddb, SEED_ITEMS);

const server = createServer((req, res) => {
  const chunks: Buffer[] = [];
  let size = 0;
  req.on('data', (chunk: Buffer) => {
    size += chunk.byteLength;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  });
  req.on('end', () => {
    const method = req.method ?? 'GET';
    const url = req.url ?? '/';
    const send = (status: number, headers: Record<string, string>, body: string) => {
      res.writeHead(status, headers).end(body);
      console.log(`${method} ${url.split('?')[0] ?? ''} -> ${status}`);
    };
    if (size > MAX_BODY_BYTES) {
      send(413, { 'content-type': 'application/json' }, '{"message":"Request Entity Too Large"}');
      return;
    }
    let event: ReturnType<typeof toEvent>;
    try {
      event = toEvent(method, url, req.headers, Buffer.concat(chunks).toString('utf8'), Date.now(), randomUUID());
    } catch {
      send(400, { 'content-type': 'application/json' }, '{"message":"Bad Request"}');
      return;
    }
    if (event === null) {
      send(404, { 'content-type': 'application/json' }, '{"message":"Not Found"}');
      return;
    }
    handler(event, { awsRequestId: event.requestContext.requestId, functionName: 'darwaza-local' }).then(
      (result) => send(result.statusCode, result.headers ?? {}, result.body),
      () => send(500, { 'content-type': 'application/json' }, '{"message":"Internal Server Error"}'),
    );
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Darwaza local API on http://${HOST}:${PORT} (in-memory table, ${SEED_ITEMS.length} seeded residents)`);
});
