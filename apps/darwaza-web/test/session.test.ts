import assert from 'node:assert/strict';
import { test } from 'node:test';
import { USER_ID_RE } from '@darwaza/api/constants';
import {
  DEMO_IMPORTED_USER_ID,
  SESSION_STORAGE_KEY,
  clearUserId,
  getUserId,
  setUserId,
  subscribeSession,
} from '../src/session.ts';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** A small in-memory sessionStorage. */
function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

/** Runs `fn` with `globalThis.sessionStorage` replaced by `storage`, then restores it. */
function withSessionStorage(storage: StorageLike, fn: () => void): void {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { value: storage, configurable: true, writable: true });
  try {
    fn();
  } finally {
    if (saved === undefined) Reflect.deleteProperty(globalThis, 'sessionStorage');
    else Object.defineProperty(globalThis, 'sessionStorage', saved);
  }
}

test('re-exports the session key and the demo user id', () => {
  assert.equal(SESSION_STORAGE_KEY, 'darwaza.userId');
  assert.match(DEMO_IMPORTED_USER_ID, USER_ID_RE);
});

test('getUserId: empty storage gives null', () => {
  withSessionStorage(memoryStorage(), () => {
    assert.equal(getUserId(), null);
  });
});

test('setUserId stores a valid id under darwaza.userId; getUserId reads it back', () => {
  const storage = memoryStorage();
  withSessionStorage(storage, () => {
    setUserId('u_2b8d4f6a1c3e5079');
    assert.equal(storage.data.get('darwaza.userId'), 'u_2b8d4f6a1c3e5079');
    assert.equal(getUserId(), 'u_2b8d4f6a1c3e5079');
  });
});

test('getUserId: a stored value that is not a user id gives null', () => {
  for (const value of ['Kiran', '', 'u_2B8D4F6A1C3E5079', 'u_2b8d4f6a1c3e507', ' u_2b8d4f6a1c3e5079']) {
    withSessionStorage(memoryStorage({ 'darwaza.userId': value }), () => {
      assert.equal(getUserId(), null, JSON.stringify(value));
    });
  }
});

test('clearUserId removes the stored id', () => {
  const storage = memoryStorage({ 'darwaza.userId': 'u_2b8d4f6a1c3e5079' });
  withSessionStorage(storage, () => {
    clearUserId();
    assert.equal(storage.data.has('darwaza.userId'), false);
    assert.equal(getUserId(), null);
  });
});

test('setUserId ignores a value that is not a user id', () => {
  const storage = memoryStorage();
  withSessionStorage(storage, () => {
    setUserId('not-an-id');
    assert.equal(storage.data.has('darwaza.userId'), false);
  });
});

test('sessionStorage is looked up on every call', () => {
  withSessionStorage(memoryStorage({ 'darwaza.userId': 'u_2b8d4f6a1c3e5079' }), () => {
    assert.equal(getUserId(), 'u_2b8d4f6a1c3e5079');
  });
  withSessionStorage(memoryStorage({ 'darwaza.userId': DEMO_IMPORTED_USER_ID }), () => {
    assert.equal(getUserId(), DEMO_IMPORTED_USER_ID);
  });
});

test('a storage that throws behaves like an empty one', () => {
  const broken: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  withSessionStorage(broken, () => {
    assert.equal(getUserId(), null);
    assert.doesNotThrow(() => setUserId('u_2b8d4f6a1c3e5079'));
    assert.doesNotThrow(() => clearUserId());
  });
});

test('no sessionStorage at all: getUserId gives null', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Reflect.deleteProperty(globalThis, 'sessionStorage');
  try {
    assert.equal(getUserId(), null);
    assert.doesNotThrow(() => clearUserId());
  } finally {
    if (saved !== undefined) Object.defineProperty(globalThis, 'sessionStorage', saved);
  }
});

test('subscribeSession: the listener is called when setUserId and clearUserId change the id', () => {
  withSessionStorage(memoryStorage(), () => {
    let calls = 0;
    const unsubscribe = subscribeSession(() => {
      calls += 1;
    });
    try {
      setUserId('u_2b8d4f6a1c3e5079');
      assert.equal(calls, 1);
      setUserId('u_0123456789abcdef');
      assert.equal(calls, 2);
      clearUserId();
      assert.equal(getUserId(), null);
      assert.equal(calls, 3);
    } finally {
      unsubscribe();
    }
  });
});

test('subscribeSession: the listener sees the new id when it is called', () => {
  withSessionStorage(memoryStorage(), () => {
    const seen: (string | null)[] = [];
    const unsubscribe = subscribeSession(() => {
      seen.push(getUserId());
    });
    try {
      setUserId('u_2b8d4f6a1c3e5079');
      clearUserId();
      assert.deepEqual(seen, ['u_2b8d4f6a1c3e5079', null]);
    } finally {
      unsubscribe();
    }
  });
});

test('subscribeSession: no call when nothing changes', () => {
  withSessionStorage(memoryStorage({ 'darwaza.userId': 'u_2b8d4f6a1c3e5079' }), () => {
    let calls = 0;
    const unsubscribe = subscribeSession(() => {
      calls += 1;
    });
    try {
      setUserId('u_2b8d4f6a1c3e5079');
      setUserId('not-an-id');
      clearUserId();
      clearUserId();
      assert.equal(calls, 1, 'only the first clearUserId changes the id');
    } finally {
      unsubscribe();
    }
  });
});

test('subscribeSession: after unsubscribe the listener is not called', () => {
  withSessionStorage(memoryStorage(), () => {
    let first = 0;
    let second = 0;
    const unsubscribeFirst = subscribeSession(() => {
      first += 1;
    });
    const unsubscribeSecond = subscribeSession(() => {
      second += 1;
    });
    try {
      setUserId('u_2b8d4f6a1c3e5079');
      unsubscribeFirst();
      clearUserId();
      assert.equal(first, 1);
      assert.equal(second, 2);
      unsubscribeFirst();
      setUserId('u_2b8d4f6a1c3e5079');
      assert.equal(first, 1, 'unsubscribing twice is harmless');
      assert.equal(second, 3);
    } finally {
      unsubscribeSecond();
    }
  });
});

test('subscribeSession: a storage that throws never calls the listener', () => {
  const broken: StorageLike = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  withSessionStorage(broken, () => {
    let calls = 0;
    const unsubscribe = subscribeSession(() => {
      calls += 1;
    });
    try {
      setUserId('u_2b8d4f6a1c3e5079');
      clearUserId();
      assert.equal(calls, 0);
    } finally {
      unsubscribe();
    }
  });
});
