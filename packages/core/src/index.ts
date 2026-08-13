/**
 * @xodoc/core — the reference implementation of the XODOC standard.
 *
 * A .xodoc is a ZIP archive of schema-validated JSON: structured content,
 * an interactive field layer, AI self-description, render theming, and a
 * hash-chained signature/audit log, in one portable file. This package
 * reads, writes, validates, and verifies the container. It IS the standard:
 * behavior here defines what a conforming XODOC v1 reader/writer does.
 */

export * from './types.js';
export * from './errors.js';
export { ulid, xodId, XOD_ID_PATTERN } from './ulid.js';
export { sha256Hex } from './hash.js';
export { canonicalJson, docStateHash } from './canonical.js';
export { validateDocument, validateMember } from './validate.js';
export type { ValidationIssue, ValidationResult } from './validate.js';
export { walkBlocks, getBlockById, duplicateBlockIds, collectFieldAnchors, plainText } from './blocks.js';
export type { FieldAnchorRef } from './blocks.js';
export { appendAuditEvent, verifyAuditChain } from './audit.js';
export type { NewAuditEvent, AuditChainCheck } from './audit.js';
export {
  writeXodoc,
  readXodoc,
  verifyXodoc,
  XODOC_MIME,
  XODOC_EXTENSION,
} from './container.js';
export type { IntegrityReport, ReadOptions, ReadResult, WriteOptions } from './container.js';
export { createXodoc, touch, FORMAT_VERSION, GENERATOR } from './create.js';
export type { CreateXodocInit } from './create.js';
export { allSchemas } from './schemas.gen.js';
