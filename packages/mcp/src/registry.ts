import { readXodoc, verifyAuditChain } from '@xodoc/core';
import type { IntegrityReport, ReadResult, XodocDocument } from '@xodoc/core';

/**
 * A loaded .xodoc plus everything the server needs to answer for it.
 * Documents are read non-strict so a container with integrity or
 * validation problems can still be *inspected* — tools that expose
 * content always report trust status alongside it.
 */
export interface LoadedDocument {
  /** Manifest id ("xod_" + ULID) — the address agents use in tool calls. */
  id: string;
  /** Where the container came from (file path or caller-supplied name). */
  source: string;
  doc: XodocDocument;
  integrity: IntegrityReport;
  validation: ReadResult['validation'];
}

/** Compact trust summary attached to tool responses. */
export interface TrustStatus {
  integrityOk: boolean;
  schemaValid: boolean;
  auditChainOk: boolean | null;
}

export function trustStatus(entry: LoadedDocument): TrustStatus {
  return {
    integrityOk: entry.integrity.ok,
    schemaValid: entry.validation.valid,
    auditChainOk: entry.doc.audit ? verifyAuditChain(entry.doc).ok : null,
  };
}

export class DocumentRegistry {
  private byId = new Map<string, LoadedDocument>();

  /** Load container bytes into the registry; returns the entry. */
  add(bytes: Uint8Array, source: string): LoadedDocument {
    const { doc, integrity, validation } = readXodoc(bytes, { strict: false });
    const entry: LoadedDocument = { id: doc.manifest.id, source, doc, integrity, validation };
    this.byId.set(entry.id, entry);
    return entry;
  }

  list(): LoadedDocument[] {
    return [...this.byId.values()];
  }

  /**
   * Resolve a document by id. With no id, resolves only when exactly one
   * document is loaded — the single-document convenience every tool offers.
   */
  resolve(docId?: string): LoadedDocument {
    if (docId) {
      const entry = this.byId.get(docId);
      if (!entry) {
        throw new Error(
          `no loaded document with id "${docId}" — call list_documents for available ids`,
        );
      }
      return entry;
    }
    const all = this.list();
    if (all.length === 1) return all[0];
    if (all.length === 0) throw new Error('no documents loaded');
    throw new Error(
      `${all.length} documents loaded — pass docId (see list_documents)`,
    );
  }
}
