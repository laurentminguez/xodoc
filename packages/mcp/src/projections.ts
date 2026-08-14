import { collectFieldAnchors, isFieldAnchorRun, walkBlocks } from '@xodoc/core';
import type { Block, Run, XodocDocument } from '@xodoc/core';

function runsText(runs: Run[] | undefined): string {
  return (runs ?? [])
    .map((r) => (isFieldAnchorRun(r) ? `{{${r.field}}}` : r.text))
    .join('');
}

/** Text a block contributes directly (child blocks excluded). */
export function blockOwnText(block: Block): string {
  const parts: string[] = [];
  if (block.runs?.length) parts.push(runsText(block.runs));
  for (const item of block.items ?? []) {
    if (item.runs?.length) parts.push(runsText(item.runs));
  }
  for (const row of block.rows ?? []) {
    const cells = (row.cells ?? []).map((c) => runsText(c.runs)).filter(Boolean);
    if (cells.length) parts.push(cells.join(' | '));
  }
  if (block.type === 'clause' && block.title) {
    parts.unshift(`${block.number ?? ''} ${block.title}`.trim());
  }
  return parts.join('\n');
}

export interface OutlineEntry {
  blockId: string;
  type: string;
  /** Heading level for headings; nesting depth elsewhere. */
  level: number;
  text: string;
}

/** Structural skeleton: headings, sections, and clauses with block ids. */
export function outline(doc: XodocDocument): OutlineEntry[] {
  const entries: OutlineEntry[] = [];
  const visit = (blocks: Block[], depth: number) => {
    for (const block of blocks) {
      if (block.type === 'heading') {
        entries.push({
          blockId: block.id,
          type: 'heading',
          level: typeof block.level === 'number' ? block.level : depth + 1,
          text: blockOwnText(block),
        });
      } else if (block.type === 'section' || block.type === 'clause') {
        entries.push({
          blockId: block.id,
          type: block.type,
          level: depth + 1,
          text:
            block.type === 'clause'
              ? `${block.number ?? ''} ${block.title ?? ''}`.trim()
              : String(block.title ?? ''),
        });
      }
      if (block.children) visit(block.children, depth + 1);
    }
  };
  visit(doc.content.blocks, 0);
  return entries;
}

export interface SearchHit {
  blockId: string;
  type: string;
  snippet: string;
}

/** Case-insensitive text search across every block's own text. */
export function searchBlocks(doc: XodocDocument, query: string, limit = 20): SearchHit[] {
  const needle = query.toLowerCase();
  const hits: SearchHit[] = [];
  for (const block of walkBlocks(doc.content.blocks)) {
    const text = blockOwnText(block);
    const at = text.toLowerCase().indexOf(needle);
    if (at === -1) continue;
    const start = Math.max(0, at - 60);
    const end = Math.min(text.length, at + needle.length + 60);
    const snippet =
      (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    hits.push({ blockId: block.id, type: block.type, snippet });
    if (hits.length >= limit) break;
  }
  return hits;
}

export interface FieldOverview {
  id: string;
  type: string;
  label?: string;
  role?: string;
  required?: boolean;
  value?: unknown;
  /** Block ids where the content flow binds this field. */
  anchors: string[];
}

export function fieldsOverview(doc: XodocDocument): {
  fields: FieldOverview[];
  roles: unknown[];
  rules: unknown[];
} {
  const anchorsByField = new Map<string, string[]>();
  for (const ref of collectFieldAnchors(doc.content)) {
    const list = anchorsByField.get(ref.field) ?? [];
    list.push(ref.blockId);
    anchorsByField.set(ref.field, list);
  }
  const fields = (doc.fields?.fields ?? []).map((f) => ({
    id: f.id,
    type: String(f.type),
    label: f.label,
    role: f.role,
    required: f.required,
    value: f.value,
    anchors: anchorsByField.get(f.id) ?? [],
  }));
  return { fields, roles: doc.fields?.roles ?? [], rules: doc.fields?.rules ?? [] };
}
