import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  XOD_ID_PATTERN,
  allSchemas,
  appendAuditEvent,
  canonicalJson,
  collectFieldAnchors,
  docStateHash,
  getBlockById,
  plainText,
  ulid,
  verifyAuditChain,
  xodId,
} from '../src/index.js';
import { buildSampleDoc } from './fixtures.js';

describe('ids', () => {
  it('generates spec-conformant xod_ ids', () => {
    const id = xodId();
    expect(id).toMatch(XOD_ID_PATTERN);
  });

  it('ulids are time-ordered across milliseconds', () => {
    const a = ulid(1_000_000);
    const b = ulid(2_000_000);
    expect(a < b).toBe(true);
    expect(ulid()).toHaveLength(26);
  });
});

describe('canonical JSON', () => {
  it('is key-order independent', () => {
    expect(canonicalJson({ b: 1, a: [{ y: 2, x: 3 }] })).toBe(canonicalJson({ a: [{ x: 3, y: 2 }], b: 1 }));
  });

  it('docStateHash covers content and fields, not advisory layers', () => {
    const doc = buildSampleDoc();
    const before = docStateHash(doc.content, doc.fields);
    doc.ai!.summary!.short = 'A completely different summary.';
    expect(docStateHash(doc.content, doc.fields)).toBe(before);
    doc.fields!.fields[0]!.value = 'Jane Buyer';
    expect(docStateHash(doc.content, doc.fields)).not.toBe(before);
  });
});

describe('audit chain', () => {
  it('appends linked events and verifies', () => {
    const doc = buildSampleDoc();
    appendAuditEvent(doc, { event: 'sent', to: 'buyer@example.com', channel: 'email' });
    doc.fields!.fields[0]!.value = 'Jane Buyer';
    appendAuditEvent(doc, { event: 'filled', field: 'buyer_name', role: 'buyer' });
    const check = verifyAuditChain(doc);
    expect(check.ok).toBe(true);
    expect(doc.audit!.chain.map((e) => e.seq)).toEqual([1, 2, 3]);
    expect(doc.audit!.chain[2]!.prevHash).toBeDefined();
  });

  it('detects content changed after the last event', () => {
    const doc = buildSampleDoc();
    doc.content.blocks[0]!.runs![0]! = { text: 'Edited after signing' };
    const check = verifyAuditChain(doc);
    expect(check.ok).toBe(false);
    expect(check.issues.join(' ')).toMatch(/state has changed/);
  });

  it('detects a rewritten middle event', () => {
    const doc = buildSampleDoc();
    appendAuditEvent(doc, { event: 'sent', to: 'buyer@example.com' });
    appendAuditEvent(doc, { event: 'viewed', role: 'buyer' });
    doc.audit!.chain[1]!.to = 'attacker@example.com';
    const check = verifyAuditChain(doc);
    expect(check.ok).toBe(false);
    expect(check.issues.join(' ')).toMatch(/prevHash/);
  });
});

describe('block utilities', () => {
  it('finds blocks anywhere in the tree', () => {
    const doc = buildSampleDoc();
    expect(getBlockById(doc.content, 'b6a')?.type).toBe('fieldAnchor');
  });

  it('collects inline and block field anchors', () => {
    const doc = buildSampleDoc();
    const anchors = collectFieldAnchors(doc.content);
    const fields = anchors.map((a) => a.field);
    expect(fields).toContain('buyer_name'); // inline run
    expect(fields).toContain('buyer_sig'); // block anchor
    expect(fields).toContain('purchase_price'); // inside a table cell
  });

  it('plainText flattens the document with placeholders', () => {
    const text = plainText(buildSampleDoc().content);
    expect(text).toContain('Purchase Agreement');
    expect(text).toContain('{{buyer_name}}');
    expect(text).toContain('Inspection contingency');
  });
});

describe('published schemas', () => {
  it('embedded schemas are in sync with schemas/1.0/*.schema.json', () => {
    const dir = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', 'schemas', '1.0');
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.schema.json'))) {
      const name = file.replace('.schema.json', '') as keyof typeof allSchemas;
      const canonical = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      expect(allSchemas[name], `schemas.gen.ts stale for ${file} — run npm run gen:schemas`).toEqual(canonical);
    }
    expect(Object.keys(allSchemas).sort()).toEqual(['ai', 'audit', 'content', 'fields', 'manifest', 'render']);
  });
});
