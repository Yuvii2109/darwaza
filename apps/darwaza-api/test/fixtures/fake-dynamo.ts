// Test helper: answers DynamoDB calls in memory, before any network or credential step.

export interface FakeCall {
  op: string; // the low-level command name without "Command": GetItem, PutItem, ...
  input: Record<string, unknown>; // plain JS, before marshalling
}

export interface FakeDynamo {
  calls: FakeCall[];
  answer: (call: FakeCall) => Record<string, unknown>;
}

interface Args {
  input: Record<string, unknown>;
}
interface Context {
  commandName?: string;
}
interface Stack {
  add(middleware: never, options: { step: 'initialize'; name: string; priority: 'low' }): void;
}

/** Adds one initialize-step middleware that records each call and resolves with `answer(call)`. It never calls next. */
export function attachFakeDynamo(client: { middlewareStack: Stack }): FakeDynamo {
  const fake: FakeDynamo = { calls: [], answer: () => ({}) };
  const middleware = (_next: unknown, context: Context) => async (args: Args) => {
    const call: FakeCall = {
      op: (context.commandName ?? 'Unknown').replace(/Command$/, ''),
      input: structuredClone(args.input),
    };
    fake.calls.push(call);
    return { output: { ...fake.answer(call), $metadata: {} } };
  };
  client.middlewareStack.add(middleware as never, { step: 'initialize', name: 'testFakeDynamo', priority: 'low' });
  return fake;
}

/** An error shaped like the SDK's conditional-check failure. */
export function conditionalCheckFailed(): Error {
  const err = new Error('The conditional request failed');
  err.name = 'ConditionalCheckFailedException';
  return err;
}
