// The signed-in user's id, kept in sessionStorage (per tab, cleared when the tab closes).
// Storage is looked up on every call, and a storage that throws (blocked storage,
// sandboxed frames) behaves like an empty one.

import { SESSION_STORAGE_KEY, USER_ID_RE } from './constants.ts';

export { DEMO_IMPORTED_USER_ID, SESSION_STORAGE_KEY } from './constants.ts';

const listeners = new Set<() => void>();

/** The stored user id when it is a valid id (`USER_ID_RE`), else null. */
export function getUserId(): string | null {
  try {
    const value = globalThis.sessionStorage.getItem(SESSION_STORAGE_KEY);
    return value !== null && USER_ID_RE.test(value) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Calls `listener` after `setUserId` or `clearUserId` changes what `getUserId` returns.
 * Returns a function that removes the listener. Shaped for React's `useSyncExternalStore`.
 */
export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Runs `change`, then tells the listeners if the user id it leaves differs from before. */
function changeSession(change: () => void): void {
  const before = getUserId();
  change();
  if (getUserId() === before) return;
  for (const listener of [...listeners]) listener();
}

/** Stores a valid user id; anything that is not a valid id is ignored. */
export function setUserId(userId: string): void {
  if (!USER_ID_RE.test(userId)) return;
  changeSession(() => {
    try {
      globalThis.sessionStorage.setItem(SESSION_STORAGE_KEY, userId);
    } catch {
      // Storage unavailable: the user stays signed out.
    }
  });
}

export function clearUserId(): void {
  changeSession(() => {
    try {
      globalThis.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Storage unavailable: nothing is stored.
    }
  });
}
