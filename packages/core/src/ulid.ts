import { randomBytes } from 'node:crypto';

/** Crockford base32 alphabet (no I, L, O, U). */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Generate a ULID: 10 chars of millisecond timestamp + 16 chars of
 * randomness, Crockford base32. Lexically sortable by creation time.
 */
export function ulid(now: number = Date.now()): string {
  let time = now;
  let t = '';
  for (let i = 0; i < 10; i++) {
    t = ALPHABET[time % 32] + t;
    time = Math.floor(time / 32);
  }
  // 256 is divisible by 32, so byte % 32 is uniform.
  const rand = randomBytes(16);
  let r = '';
  for (let i = 0; i < 16; i++) r += ALPHABET[rand[i]! % 32];
  return t + r;
}

/** Generate an XODOC document id: "xod_" + ULID. */
export function xodId(now?: number): string {
  return `xod_${ulid(now)}`;
}

export const XOD_ID_PATTERN = /^xod_[0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{26}$/;
