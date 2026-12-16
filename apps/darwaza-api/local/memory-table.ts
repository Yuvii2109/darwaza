// Local development only: an in-memory AppTable behind the real DynamoDB client.
import type { AttributeValue } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { Item } from '../src/types.ts';

interface Args {
  input: Record<string, unknown>;
}
interface Context {
  commandName?: string;
}
interface Stack {
  add(middleware: never, options: { step: 'initialize'; name: string; priority: 'low' }): void;
}

export interface MemoryTable {
  /** Items by "pk\u0000sk". */
  items: Map<string, Item>;
}

function keyOf(key: unknown): string {
  const k = key as { pk?: unknown; sk?: unknown } | undefined;
  if (typeof k?.pk !== 'string' || typeof k.sk !== 'string') throw new Error('MemoryTable: key needs string pk and sk');
  return k.pk + '\u0000' + k.sk;
}

/** The options `DynamoDBDocument.from(client)` uses when it is given no `translateConfig`. */
const MARSHALL_OPTIONS = { convertTopLevelContainer: true } as const;
const UNMARSHALL_OPTIONS = { convertWithoutMapWrapper: true } as const;

/**
 * The item (or key) DynamoDB would hand back after a put through lib-dynamodb. Each attribute goes through the
 * same `marshall` and `unmarshall` calls lib-dynamodb makes, and top-level `undefined` and function attributes
 * are dropped the way it drops them. Anything lib-dynamodb refuses (NaN, Infinity, unsafe integers, Dates and
 * other class instances, empty sets, `undefined` inside a list or map) throws the same error here, so the local
 * API fails (500) where the deployed one would.
 */
export function marshallRoundTrip(value: unknown): Item {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('MemoryTable: an item or key must be an object');
  }
  const out: Record<string, unknown> = {};
  for (const [name, attribute] of Object.entries(value as Record<string, unknown>)) {
    if (attribute === undefined || typeof attribute === 'function') continue;
    out[name] = unmarshall(marshall(attribute, MARSHALL_OPTIONS) as AttributeValue, UNMARSHALL_OPTIONS);
  }
  return out as Item;
}

/**
 * Answers GetItem and PutItem (optionally with `attribute_not_exists(pk)`) from memory, before any
 * network, region or credential step. Any other operation fails loudly.
 */
export function attachMemoryTable(client: { middlewareStack: Stack }, seed: readonly Item[] = []): MemoryTable {
  const table: MemoryTable = { items: new Map(seed.map((item) => [keyOf(item), marshallRoundTrip(item)])) };
  const middleware = (_next: unknown, context: Context) => async (args: Args) => {
    const op = (context.commandName ?? '').replace(/Command$/, '');
    const input = args.input;
    if (op === 'GetItem') {
      const item = table.items.get(keyOf(marshallRoundTrip(input.Key)));
      return { output: { ...(item ? { Item: structuredClone(item) } : {}), $metadata: {} } };
    }
    if (op === 'PutItem') {
      const item = marshallRoundTrip(input.Item);
      const key = keyOf(item);
      if (input.ConditionExpression === 'attribute_not_exists(pk)' && table.items.has(key)) {
        const err = new Error('The conditional request failed');
        err.name = 'ConditionalCheckFailedException';
        throw err;
      }
      if (input.ConditionExpression !== undefined && input.ConditionExpression !== 'attribute_not_exists(pk)') {
        throw new Error('MemoryTable: unsupported condition ' + JSON.stringify(input.ConditionExpression));
      }
      table.items.set(key, item);
      return { output: { $metadata: {} } };
    }
    throw new Error('MemoryTable: unsupported operation ' + op);
  };
  client.middlewareStack.add(middleware as never, { step: 'initialize', name: 'localMemoryTable', priority: 'low' });
  return table;
}
