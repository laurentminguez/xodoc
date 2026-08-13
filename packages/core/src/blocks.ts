import type { Block, ContentDoc, Run } from './types.js';
import { isFieldAnchorRun } from './types.js';

/**
 * Depth-first walk over every block in the tree, including blocks nested
 * in section/clause children, list item children, and table cells.
 */
export function* walkBlocks(blocks: Block[]): Generator<Block> {
  for (const block of blocks) {
    yield block;
    if (block.children) yield* walkBlocks(block.children);
    if (block.items) {
      for (const item of block.items) {
        if (item.children) yield* walkBlocks(item.children);
      }
    }
    if (block.rows) {
      for (const row of block.rows) {
        for (const cell of row.cells ?? []) {
          if (cell.blocks) yield* walkBlocks(cell.blocks);
        }
      }
    }
  }
}

export function getBlockById(content: ContentDoc, id: string): Block | undefined {
  for (const block of walkBlocks(content.blocks)) {
    if (block.id === id) return block;
  }
  return undefined;
}

export function duplicateBlockIds(content: ContentDoc): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const block of walkBlocks(content.blocks)) {
    if (seen.has(block.id)) dupes.add(block.id);
    seen.add(block.id);
  }
  return [...dupes];
}

export interface FieldAnchorRef {
  blockId: string;
  field: string;
  /** 'block' for a fieldAnchor block, 'inline' for a fieldAnchor run inside a paragraph. */
  kind: 'block' | 'inline';
}

/** Every place the content flow binds a fields.json field. */
export function collectFieldAnchors(content: ContentDoc): FieldAnchorRef[] {
  const refs: FieldAnchorRef[] = [];
  const scanRuns = (blockId: string, runs: Run[] | undefined) => {
    for (const run of runs ?? []) {
      if (isFieldAnchorRun(run)) refs.push({ blockId, field: run.field, kind: 'inline' });
    }
  };
  for (const block of walkBlocks(content.blocks)) {
    if (block.type === 'fieldAnchor' && block.field) {
      refs.push({ blockId: block.id, field: block.field, kind: 'block' });
    }
    scanRuns(block.id, block.runs);
    for (const item of block.items ?? []) scanRuns(block.id, item.runs);
    for (const row of block.rows ?? []) {
      for (const cell of row.cells ?? []) scanRuns(block.id, cell.runs);
    }
  }
  return refs;
}

function runsText(runs: Run[] | undefined): string {
  return (runs ?? [])
    .map((r) => (isFieldAnchorRun(r) ? `{{${r.field}}}` : r.text))
    .join('');
}

/**
 * Flatten the document to plain text (one line per block, field anchors as
 * {{field_id}} placeholders). Handy for quick LLM context and search.
 */
export function plainText(content: ContentDoc): string {
  const lines: string[] = [];
  for (const block of walkBlocks(content.blocks)) {
    if (block.runs?.length) lines.push(runsText(block.runs));
    for (const item of block.items ?? []) {
      if (item.runs?.length) lines.push(runsText(item.runs));
    }
    for (const row of block.rows ?? []) {
      const cells = (row.cells ?? []).map((c) => runsText(c.runs)).filter(Boolean);
      if (cells.length) lines.push(cells.join(' | '));
    }
    if (block.type === 'clause' && block.title) lines.push(`${block.number ?? ''} ${block.title}`.trim());
  }
  return lines.filter(Boolean).join('\n');
}
