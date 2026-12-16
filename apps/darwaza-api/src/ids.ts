/** `2 * bytes` lowercase hex characters from the platform CSPRNG; never all zeros. */
export function randomHex(bytes: number): string {
  for (;;) {
    const buf = new Uint8Array(bytes);
    globalThis.crypto.getRandomValues(buf);
    const hex = Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
    if (/[^0]/.test(hex)) return hex;
  }
}

export function newUserId(): string {
  return 'u_' + randomHex(8);
}

export function newPassId(): string {
  return 'p_' + randomHex(8);
}

export function newPayId(): string {
  return 'pay_' + randomHex(8);
}

/** The flat number shown for a user: "D-100" to "D-999", from the first four hex digits of the id. */
export function flatOf(userId: string): string {
  return 'D-' + String(100 + (parseInt(userId.slice(2, 6), 16) % 900));
}
