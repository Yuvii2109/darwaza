import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocument } from '@aws-sdk/lib-dynamodb';

/** The one low-level client. `doc` shares its middleware stack, so middleware added here sees every call. */
export const ddb = new DynamoDBClient({});

/** Every route reads and writes through this document client (`get` and `put` only). It is a DynamoDBDocumentClient. */
export const doc = DynamoDBDocument.from(ddb);

/** The physical name of a table, read at call time. */
export function tableName(logical: 'AppTable'): string {
  return process.env.APP_TABLE ?? logical;
}
