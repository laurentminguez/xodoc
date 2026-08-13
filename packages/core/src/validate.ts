import { Ajv2020 } from 'ajv/dist/2020.js';
import type { ValidateFunction } from 'ajv/dist/2020.js';
import ajvFormats from 'ajv-formats';

// CJS/ESM interop: at runtime the default import IS the plugin function;
// under NodeNext the types see the module namespace, whose .default is it.
const addFormats = ajvFormats as unknown as (typeof ajvFormats)['default'];
import { allSchemas } from './schemas.gen.js';
import { collectFieldAnchors, duplicateBlockIds } from './blocks.js';
import type { XodocDocument } from './types.js';

export interface ValidationIssue {
  /** Which container member the issue is in (e.g. "fields.json" or "document" for cross-layer checks). */
  file: string;
  /** JSON pointer-ish path inside that member. */
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

const ajv = new Ajv2020({ allErrors: true, strict: false, allowUnionTypes: true });
addFormats(ajv);

const validators: Record<string, ValidateFunction> = {};
for (const [name, schema] of Object.entries(allSchemas)) {
  validators[name] = ajv.compile(schema as object);
}

const MEMBER_TO_SCHEMA: Record<string, string> = {
  'manifest.json': 'manifest',
  'content.json': 'content',
  'fields.json': 'fields',
  'render.json': 'render',
  'ai.json': 'ai',
  'audit.json': 'audit',
};

/** Validate one JSON layer against its published 1.0 schema. */
export function validateMember(member: string, value: unknown): ValidationIssue[] {
  const schemaName = MEMBER_TO_SCHEMA[member];
  if (!schemaName) return [{ file: member, path: '', message: 'no schema is defined for this member' }];
  const validate = validators[schemaName]!;
  if (validate(value)) return [];
  return (validate.errors ?? []).map((e) => ({
    file: member,
    path: e.instancePath || '/',
    message: e.message ?? 'invalid',
  }));
}

/**
 * Validate a whole in-memory document: each present layer against its
 * schema, plus the cross-layer invariants a single schema cannot express.
 * Validation is mandatory in @xodoc/core on both read and write (spec §10).
 */
export function validateDocument(doc: XodocDocument): ValidationResult {
  const issues: ValidationIssue[] = [];

  issues.push(...validateMember('manifest.json', doc.manifest));
  issues.push(...validateMember('content.json', doc.content));
  if (doc.fields) issues.push(...validateMember('fields.json', doc.fields));
  if (doc.render) issues.push(...validateMember('render.json', doc.render));
  if (doc.ai) issues.push(...validateMember('ai.json', doc.ai));
  if (doc.audit) issues.push(...validateMember('audit.json', doc.audit));

  // Cross-layer invariants.
  for (const id of duplicateBlockIds(doc.content)) {
    issues.push({ file: 'content.json', path: `/blocks`, message: `duplicate block id "${id}"` });
  }

  const fieldIds = new Set((doc.fields?.fields ?? []).map((f) => f.id));
  for (const anchor of collectFieldAnchors(doc.content)) {
    if (!fieldIds.has(anchor.field)) {
      issues.push({
        file: 'content.json',
        path: `/blocks (block "${anchor.blockId}")`,
        message: `fieldAnchor references "${anchor.field}", which is not defined in fields.json`,
      });
    }
  }

  const roleIds = new Set((doc.fields?.roles ?? []).map((r) => r.id));
  if (doc.fields?.roles) {
    for (const field of doc.fields.fields) {
      if (field.role && !roleIds.has(field.role)) {
        issues.push({
          file: 'fields.json',
          path: `/fields (field "${field.id}")`,
          message: `field is bound to role "${field.role}", which is not defined in roles[]`,
        });
      }
    }
  }

  if (doc.manifest.class === 'wrapped') {
    const original = doc.manifest.fidelity?.original;
    if (original && !doc.attachments.has(original)) {
      issues.push({
        file: 'manifest.json',
        path: '/fidelity/original',
        message: `wrapped document declares original "${original}" but the container has no such member`,
      });
    }
  }

  return { valid: issues.length === 0, issues };
}
