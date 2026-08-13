import { canonicalJson, docStateHash } from './canonical.js';
import { sha256Hex } from './hash.js';
import type { AuditEvent, XodocDocument } from './types.js';

/**
 * Caller-supplied event semantics. seq, docHash, and prevHash are always
 * computed by appendAuditEvent; at defaults to now.
 */
export interface NewAuditEvent {
  event: string;
  at?: string;
  actor?: string;
  role?: string;
  field?: string;
  to?: string | string[];
  channel?: string;
  method?: string;
  ip?: string;
  userAgent?: string;
  reason?: string;
  valueHash?: string;
  [key: string]: unknown;
}

/**
 * Append an event to the document's hash-chained audit log. seq, at,
 * docHash (current canonical content+fields state), and prevHash (hash of
 * the previous entry) are computed here — callers supply only the event
 * semantics. Creates audit.json on first use.
 */
export function appendAuditEvent(doc: XodocDocument, event: NewAuditEvent): AuditEvent {
  if (!doc.audit) doc.audit = { chain: [] };
  const chain = doc.audit.chain;
  const prev = chain[chain.length - 1];
  const entry: AuditEvent = {
    ...event,
    seq: chain.length + 1,
    at: event.at ?? new Date().toISOString(),
    docHash: docStateHash(doc.content, doc.fields),
    ...(prev ? { prevHash: sha256Hex(canonicalJson(prev)) } : {}),
  };
  chain.push(entry);
  return entry;
}

export interface AuditChainCheck {
  ok: boolean;
  issues: string[];
}

/**
 * Verify the audit chain's internal consistency: sequence numbers are
 * 1..n, every prevHash matches the hash of the previous entry, and the
 * latest docHash matches the document's current state. Historical
 * docHash values reflect past states and cannot be recomputed from the
 * present document — that is the point of recording them.
 */
export function verifyAuditChain(doc: XodocDocument): AuditChainCheck {
  const issues: string[] = [];
  const chain = doc.audit?.chain ?? [];
  chain.forEach((entry, i) => {
    if (entry.seq !== i + 1) issues.push(`entry ${i} has seq ${entry.seq}, expected ${i + 1}`);
    if (i === 0) {
      if (entry.prevHash) issues.push('first entry must not carry prevHash');
    } else {
      const expected = sha256Hex(canonicalJson(chain[i - 1]));
      if (entry.prevHash !== expected) issues.push(`entry seq ${entry.seq} prevHash does not match entry seq ${entry.seq - 1}`);
    }
  });
  const last = chain[chain.length - 1];
  if (last && last.docHash !== docStateHash(doc.content, doc.fields)) {
    issues.push('document state has changed since the last audit event (latest docHash does not match)');
  }
  return { ok: issues.length === 0, issues };
}
