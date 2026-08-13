import { sha256Hex } from './hash.js';
import type { ContentDoc, FieldsDoc } from './types.js';

/**
 * Canonical JSON: object keys sorted lexicographically at every depth,
 * arrays kept in order, no whitespace. Two semantically equal documents
 * always canonicalize to the same bytes, which is what makes audit-chain
 * docHash values comparable across implementations.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v === undefined ? null : v)).join(',')}]`;
  const keys = Object.keys(value as Record<string, unknown>)
    .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
    .sort();
  const body = keys
    .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`)
    .join(',');
  return `{${body}}`;
}

/**
 * The document-state hash recorded by audit events: SHA-256 over the
 * canonical JSON of the authoritative layers (content + fields).
 * Advisory layers (ai, render) deliberately do not participate.
 */
export function docStateHash(content: ContentDoc, fields?: FieldsDoc): string {
  return sha256Hex(canonicalJson({ content, fields: fields ?? null }));
}
