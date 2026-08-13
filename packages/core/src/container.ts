import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Zippable, ZipOptions } from 'fflate';
import { sha256Hex } from './hash.js';
import { XodocIntegrityError, XodocParseError, XodocValidationError } from './errors.js';
import { validateDocument } from './validate.js';
import type { Manifest, ManifestFileEntry, XodocDocument } from './types.js';

export const XODOC_MIME = 'application/vnd.xodoc+zip';
export const XODOC_EXTENSION = '.xodoc';

/** The five JSON layers beside the manifest, in canonical container order. */
const JSON_MEMBERS = ['content.json', 'fields.json', 'render.json', 'ai.json', 'audit.json'] as const;
type JsonMember = (typeof JSON_MEMBERS)[number];

const MEMBER_TO_KEY: Record<JsonMember, 'content' | 'fields' | 'render' | 'ai' | 'audit'> = {
  'content.json': 'content',
  'fields.json': 'fields',
  'render.json': 'render',
  'ai.json': 'ai',
  'audit.json': 'audit',
};

export interface IntegrityReport {
  ok: boolean;
  /** Members listed in the manifest but absent from the archive. */
  missing: string[];
  /** Members whose bytes do not hash to the manifest's sha256. */
  mismatched: string[];
  /** Archive members (other than manifest.json) not listed in the manifest. */
  unlisted: string[];
}

export interface WriteOptions {
  /**
   * Validate all layers before writing (default true). Writing an invalid
   * document throws XodocValidationError; pass false only for tooling that
   * intentionally produces drafts.
   */
  validate?: boolean;
}

export interface ReadOptions {
  /**
   * strict (default true): throw on integrity or validation failure —
   * never trust content whose hashes don't check out. Non-strict returns
   * the document with the reports attached for inspection tooling.
   */
  strict?: boolean;
}

export interface ReadResult {
  doc: XodocDocument;
  integrity: IntegrityReport;
  validation: { valid: boolean; issues: { file: string; path: string; message: string }[] };
}

function stableJson(value: unknown): string {
  return JSON.stringify(value, null, 2) + '\n';
}

/**
 * Serialize a document to .xodoc bytes.
 *
 * The writer owns the manifest's file inventory: it serializes every layer
 * and attachment, hashes each member, and rewrites manifest.files. Member
 * mtimes are pinned to manifest.modified/created so identical documents
 * produce identical archives (deterministic output is what makes carrier
 * render-hash binding meaningful).
 */
export function writeXodoc(doc: XodocDocument, opts: WriteOptions = {}): Uint8Array {
  const members = new Map<string, Uint8Array>();

  for (const member of JSON_MEMBERS) {
    const layer = doc[MEMBER_TO_KEY[member]];
    if (layer !== undefined) members.set(member, strToU8(stableJson(layer)));
  }
  for (const [path, bytes] of doc.attachments) {
    if (path === 'manifest.json' || (JSON_MEMBERS as readonly string[]).includes(path)) {
      throw new XodocParseError(`attachment path "${path}" collides with a reserved JSON member`);
    }
    members.set(path, bytes);
  }

  const files: ManifestFileEntry[] = [...members.entries()]
    .map(([path, bytes]) => {
      const existing = doc.manifest.files?.find((f) => f.path === path);
      return { ...existing, path, sha256: sha256Hex(bytes) };
    })
    .sort((a, b) => a.path.localeCompare(b.path));

  const manifest: Manifest = { ...doc.manifest, files };
  const finalDoc: XodocDocument = { ...doc, manifest };

  if (opts.validate !== false) {
    const result = validateDocument(finalDoc);
    if (!result.valid) throw new XodocValidationError(result.issues);
  }

  const mtime = new Date(manifest.modified ?? manifest.created);
  const zipOpts: ZipOptions = { level: 6, mtime: isNaN(mtime.getTime()) ? new Date(0) : mtime };

  const zippable: Zippable = {
    'manifest.json': [strToU8(stableJson(manifest)), zipOpts],
  };
  // Canonical order: manifest, JSON layers, then attachments sorted by path.
  for (const member of JSON_MEMBERS) {
    const bytes = members.get(member);
    if (bytes) zippable[member] = [bytes, zipOpts];
  }
  for (const [path, bytes] of [...members.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (!(JSON_MEMBERS as readonly string[]).includes(path)) zippable[path] = [bytes, zipOpts];
  }

  // Reflect the inventory back onto the caller's document so the in-memory
  // manifest matches what was written.
  doc.manifest.files = files;

  return zipSync(zippable);
}

function parseJsonMember(path: string, bytes: Uint8Array): unknown {
  try {
    return JSON.parse(strFromU8(bytes));
  } catch (err) {
    throw new XodocParseError(`${path} is not valid JSON: ${(err as Error).message}`);
  }
}

/**
 * Read .xodoc bytes into an in-memory document, verifying the manifest's
 * SHA-256 inventory and validating every layer (strict by default — a
 * reader must be able to verify integrity before trusting content).
 */
export function readXodoc(bytes: Uint8Array, opts: ReadOptions = {}): ReadResult {
  const strict = opts.strict !== false;

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch (err) {
    throw new XodocParseError(`not a readable ZIP archive: ${(err as Error).message}`);
  }
  // Drop directory entries.
  for (const key of Object.keys(entries)) {
    if (key.endsWith('/')) delete entries[key];
  }

  const manifestBytes = entries['manifest.json'];
  if (!manifestBytes) throw new XodocParseError('container has no manifest.json');
  const manifest = parseJsonMember('manifest.json', manifestBytes) as Manifest;

  const integrity: IntegrityReport = { ok: true, missing: [], mismatched: [], unlisted: [] };
  const listed = new Set<string>();
  for (const entry of manifest.files ?? []) {
    listed.add(entry.path);
    const memberBytes = entries[entry.path];
    if (!memberBytes) {
      integrity.missing.push(entry.path);
    } else if (sha256Hex(memberBytes) !== entry.sha256) {
      integrity.mismatched.push(entry.path);
    }
  }
  for (const path of Object.keys(entries)) {
    if (path !== 'manifest.json' && !listed.has(path)) integrity.unlisted.push(path);
  }
  integrity.ok = integrity.missing.length === 0 && integrity.mismatched.length === 0;
  if (strict && !integrity.ok) throw new XodocIntegrityError(integrity);

  const contentBytes = entries['content.json'];
  if (!contentBytes) throw new XodocParseError('container has no content.json');

  const doc: XodocDocument = {
    manifest,
    content: parseJsonMember('content.json', contentBytes) as XodocDocument['content'],
    attachments: new Map(),
  };
  for (const member of JSON_MEMBERS) {
    if (member === 'content.json') continue;
    const memberBytes = entries[member];
    if (memberBytes) {
      (doc as unknown as Record<string, unknown>)[MEMBER_TO_KEY[member]] = parseJsonMember(member, memberBytes);
    }
  }
  for (const [path, data] of Object.entries(entries)) {
    if (path === 'manifest.json' || (JSON_MEMBERS as readonly string[]).includes(path)) continue;
    doc.attachments.set(path, data);
  }

  const validation = validateDocument(doc);
  if (strict && !validation.valid) throw new XodocValidationError(validation.issues);

  return { doc, integrity, validation };
}

/**
 * Integrity + validation report without trusting the content — never
 * throws for a well-formed ZIP with a parsable manifest.
 */
export function verifyXodoc(bytes: Uint8Array): { integrity: IntegrityReport; validation: ReadResult['validation'] } {
  const { integrity, validation } = readXodoc(bytes, { strict: false });
  return { integrity, validation };
}
