import { createHash } from 'node:crypto';

/** Lowercase hex SHA-256 — the only digest the XODOC v1 manifest uses. */
export function sha256Hex(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}
