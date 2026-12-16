// HTTP API (payload format 2.0) shapes and JSON values. Types only.

/** Any JSON value. Never undefined, never a function. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A DynamoDB DocumentClient item as plain JS. An absent attribute is simply not a key. */
export type Item = { [attribute: string]: JsonValue };

/** "<METHOD> <path template>", for example "POST /api/app/signin". */
export type RouteKey = string;

/** The part of the API Gateway HTTP API v2 event that Darwaza reads. API Gateway sends more. */
export interface HttpApiEvent {
  version: '2.0';
  routeKey: RouteKey;
  rawPath: string;
  rawQueryString: string;
  headers: Record<string, string>; // lowercase names
  cookies?: string[];
  pathParameters?: Record<string, string>;
  body?: string;
  isBase64Encoded: boolean;
  requestContext: {
    routeKey: RouteKey;
    requestId: string;
    timeEpoch: number; // request instant, epoch ms
    http: { method: string; path: string; sourceIp?: string; userAgent?: string };
  };
}

/** What every route returns. `body` is a JSON string. */
export interface HttpResult {
  statusCode: number;
  headers?: Record<string, string>;
  body: string;
}

/** The only Lambda context fields Darwaza could read. */
export interface LambdaContextLike {
  awsRequestId: string;
  functionName: string;
}

/** The raw app: dispatches one event. It may throw AppError (4xx) or anything else (a crash). */
export type AppHandler = (event: HttpApiEvent) => Promise<HttpResult>;

/** What Lambda calls. It never throws or rejects. */
export type LambdaHandler = (event: HttpApiEvent, context: LambdaContextLike) => Promise<HttpResult>;
