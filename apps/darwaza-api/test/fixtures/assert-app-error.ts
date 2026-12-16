import assert from 'node:assert/strict';
import { isAppError } from '../../src/errors.ts';

/** Asserts that the promise rejects with an AppError of this code and status. */
export async function rejectsWithAppError(promise: Promise<unknown>, code: string, status: number): Promise<void> {
  await assert.rejects(promise, (err: unknown) => {
    assert.ok(isAppError(err), 'expected an AppError');
    assert.equal(err.code, code);
    assert.equal(err.status, status);
    return true;
  });
}

/** Asserts that the promise rejects with an error of this name (not an AppError). */
export async function rejectsWithName(promise: Promise<unknown>, name: string): Promise<void> {
  await assert.rejects(promise, (err: unknown) => {
    assert.ok(err instanceof Error, 'expected an Error');
    assert.equal(err.name, name);
    return true;
  });
}
