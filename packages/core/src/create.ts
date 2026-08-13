import { xodId } from './ulid.js';
import { appendAuditEvent } from './audit.js';
import type {
  AiDoc,
  Block,
  DocumentClass,
  Field,
  RenderDoc,
  Role,
  Rule,
  XodocDocument,
} from './types.js';

export const FORMAT_VERSION = '1.0';
export const GENERATOR = '@xodoc/core/0.1.0';

export interface CreateXodocInit {
  title?: string;
  class?: DocumentClass;
  language?: string;
  generator?: string;
  blocks?: Block[];
  fields?: Field[];
  roles?: Role[];
  rules?: Rule[];
  render?: RenderDoc;
  ai?: AiDoc;
  /** Identity recorded on the initial 'created' audit event; omit to skip the audit layer. */
  actor?: string;
  /** Override creation time (ISO 8601); defaults to now. */
  created?: string;
}

/**
 * Create a new in-memory XODOC document with a fresh id, ready to edit
 * and write. When an actor is given, the audit chain is opened with its
 * 'created' event so provenance starts at birth.
 */
export function createXodoc(init: CreateXodocInit = {}): XodocDocument {
  const created = init.created ?? new Date().toISOString();
  const doc: XodocDocument = {
    manifest: {
      xodoc: FORMAT_VERSION,
      id: xodId(),
      class: init.class ?? 'native',
      ...(init.title !== undefined ? { title: init.title } : {}),
      created,
      modified: created,
      generator: init.generator ?? GENERATOR,
      ...(init.language !== undefined ? { language: init.language } : {}),
      files: [],
    },
    content: { blocks: init.blocks ?? [] },
    attachments: new Map(),
  };
  if (init.fields || init.roles || init.rules) {
    doc.fields = {
      fields: init.fields ?? [],
      ...(init.roles ? { roles: init.roles } : {}),
      ...(init.rules ? { rules: init.rules } : {}),
    };
  }
  if (init.render) doc.render = init.render;
  if (init.ai) doc.ai = init.ai;
  if (init.actor) {
    appendAuditEvent(doc, { event: 'created', actor: init.actor, at: created });
  }
  return doc;
}

/** Stamp a modification time (call after editing, before writing). */
export function touch(doc: XodocDocument, at?: string): void {
  doc.manifest.modified = at ?? new Date().toISOString();
}
