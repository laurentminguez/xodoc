import { describe, expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  XodocIntegrityError,
  XodocValidationError,
  readXodoc,
  verifyXodoc,
  writeXodoc,
} from '../src/index.js';
import { buildSampleDoc } from './fixtures.js';

describe('container round-trip', () => {
  it('write → read preserves every layer', () => {
    const doc = buildSampleDoc();
    const bytes = writeXodoc(doc);
    const { doc: back, integrity, validation } = readXodoc(bytes);

    expect(integrity.ok).toBe(true);
    expect(validation.valid).toBe(true);
    expect(back.manifest.id).toBe(doc.manifest.id);
    expect(back.content).toEqual(doc.content);
    expect(back.fields).toEqual(doc.fields);
    expect(back.render).toEqual(doc.render);
    expect(back.ai).toEqual(doc.ai);
    expect(back.audit).toEqual(doc.audit);
  });

  it('fills the manifest inventory with sha256 for every member', () => {
    const doc = buildSampleDoc();
    doc.attachments.set('assets/logo.png', new Uint8Array([137, 80, 78, 71]));
    writeXodoc(doc);
    const paths = doc.manifest.files.map((f) => f.path);
    expect(paths).toContain('content.json');
    expect(paths).toContain('fields.json');
    expect(paths).toContain('assets/logo.png');
    for (const f of doc.manifest.files) expect(f.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it('preserves unknown properties through a round-trip (forward compat)', () => {
    const doc = buildSampleDoc();
    (doc.content.blocks[0] as Record<string, unknown>)['x-custom'] = { future: true };
    (doc.manifest as Record<string, unknown>)['x-vendor'] = 'someday';
    const { doc: back } = readXodoc(writeXodoc(doc));
    expect((back.content.blocks[0] as Record<string, unknown>)['x-custom']).toEqual({ future: true });
    expect((back.manifest as Record<string, unknown>)['x-vendor']).toBe('someday');
  });

  it('produces identical bytes for identical documents (deterministic writer)', () => {
    const doc = buildSampleDoc();
    const a = writeXodoc(doc);
    const b = writeXodoc(doc);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });
});

describe('integrity verification', () => {
  it('detects a member silently swapped after writing', () => {
    const bytes = writeXodoc(buildSampleDoc());
    // Re-zip with modified content.json but the ORIGINAL manifest — the
    // attack the manifest inventory exists to catch.
    const entries = unzipSync(bytes);
    const content = JSON.parse(strFromU8(entries['content.json']!));
    content.blocks[0].runs[0].text = 'Tampered Agreement';
    entries['content.json'] = strToU8(JSON.stringify(content, null, 2) + '\n');
    const tampered = zipSync(entries);

    expect(() => readXodoc(tampered)).toThrow(XodocIntegrityError);
    const { integrity } = verifyXodoc(tampered);
    expect(integrity.ok).toBe(false);
    expect(integrity.mismatched).toContain('content.json');
  });

  it('reports archive members missing from the manifest as unlisted', () => {
    const bytes = writeXodoc(buildSampleDoc());
    const entries = unzipSync(bytes);
    entries['assets/sneaky.bin'] = new Uint8Array([1, 2, 3]);
    const { integrity } = verifyXodoc(zipSync(entries));
    expect(integrity.unlisted).toContain('assets/sneaky.bin');
    expect(integrity.ok).toBe(true); // unlisted is reported, not fatal
  });
});

describe('validation on write', () => {
  it('rejects a fieldAnchor that references an undefined field', () => {
    const doc = buildSampleDoc();
    doc.content.blocks.push({
      id: 'bx',
      type: 'paragraph',
      runs: [{ type: 'fieldAnchor', field: 'ghost_field' }],
    });
    expect(() => writeXodoc(doc)).toThrow(XodocValidationError);
  });

  it('rejects duplicate block ids', () => {
    const doc = buildSampleDoc();
    doc.content.blocks.push({ id: 'b1', type: 'paragraph', runs: [{ text: 'dupe' }] });
    expect(() => writeXodoc(doc)).toThrow(XodocValidationError);
  });

  it('rejects a field bound to an undefined role', () => {
    const doc = buildSampleDoc();
    doc.fields!.fields.push({ id: 'extra', type: 'text', role: 'notary' });
    expect(() => writeXodoc(doc)).toThrow(XodocValidationError);
  });

  it('rejects schema violations (heading without level)', () => {
    const doc = buildSampleDoc();
    doc.content.blocks.push({ id: 'bh', type: 'heading', runs: [{ text: 'no level' }] });
    expect(() => writeXodoc(doc)).toThrow(XodocValidationError);
  });
});
