import type { Block, Field, ListItem, Run, TableRow, XodocDocument } from '@xodoc/core';
import { isFieldAnchorRun } from '@xodoc/core';

export interface MarkdownOptions {
  /**
   * Prepend YAML frontmatter with document identity and the ai.json
   * essentials (docType, jurisdiction, short summary). This is the LLM
   * ingestion path: the projection carries its own self-description.
   * Default true.
   */
  frontmatter?: boolean;
  /** Render filled field values in place of {{placeholders}}. Default true. */
  fieldValues?: boolean;
}

interface Ctx {
  fields: Map<string, Field>;
  fieldValues: boolean;
}

function esc(text: string): string {
  // Minimal escaping: markdown-significant characters at run level.
  return text.replace(/([\\`*_[\]])/g, '\\$1');
}

function fieldPlaceholder(ctx: Ctx, fieldId: string): string {
  const field = ctx.fields.get(fieldId);
  if (ctx.fieldValues && field && field.value !== undefined && field.value !== null && field.value !== '') {
    return String(field.value);
  }
  return `{{${fieldId}}}`;
}

function renderRuns(ctx: Ctx, runs: Run[] | undefined): string {
  return (runs ?? [])
    .map((run) => {
      if (isFieldAnchorRun(run)) return fieldPlaceholder(ctx, run.field);
      let text = run.code ? `\`${run.text}\`` : esc(run.text);
      if (run.bold) text = `**${text}**`;
      if (run.italic) text = `*${text}*`;
      if (run.strike) text = `~~${text}~~`;
      if (run.underline) text = `<u>${text}</u>`;
      if (run.href) text = `[${text}](${run.href})`;
      return text;
    })
    .join('');
}

function cellText(ctx: Ctx, row: TableRow): string[] {
  return (row.cells ?? []).map((cell) => {
    const parts: string[] = [];
    if (cell.runs?.length) parts.push(renderRuns(ctx, cell.runs));
    for (const block of cell.blocks ?? []) parts.push(renderBlock(ctx, block, 0).trim());
    return parts.join(' ').replace(/\|/g, '\\|').replace(/\n+/g, ' ');
  });
}

function renderTable(ctx: Ctx, block: Block): string {
  const rows = block.rows ?? [];
  if (!rows.length) return '';
  const headerRows = block.headerRows ?? 1;
  const matrix = rows.map((r) => cellText(ctx, r));
  const width = Math.max(...matrix.map((r) => r.length));
  const pad = (r: string[]) => [...r, ...Array(width - r.length).fill('')];
  const lines: string[] = [];
  const header = headerRows >= 1 ? pad(matrix[0]!) : Array(width).fill('');
  lines.push(`| ${header.join(' | ')} |`);
  lines.push(`|${' --- |'.repeat(width)}`);
  for (const row of matrix.slice(headerRows >= 1 ? 1 : 0)) {
    lines.push(`| ${pad(row).join(' | ')} |`);
  }
  return lines.join('\n');
}

function renderListItems(ctx: Ctx, block: Block, depth: number): string {
  const style = block.style ?? 'bullet';
  const indent = '  '.repeat(depth);
  const lines: string[] = [];
  (block.items ?? []).forEach((item: ListItem, i: number) => {
    const marker =
      style === 'number' ? `${i + 1}.` : style === 'check' ? (item.checked ? '- [x]' : '- [ ]') : '-';
    lines.push(`${indent}${marker} ${renderRuns(ctx, item.runs)}`);
    for (const child of item.children ?? []) {
      if (child.type === 'list') {
        lines.push(renderListItems(ctx, child, depth + 1));
      } else {
        lines.push(
          renderBlock(ctx, child, depth + 1)
            .split('\n')
            .map((l) => (l ? `${'  '.repeat(depth + 1)}${l}` : l))
            .join('\n'),
        );
      }
    }
  });
  return lines.join('\n');
}

function renderBlock(ctx: Ctx, block: Block, depth: number): string {
  switch (block.type) {
    case 'heading': {
      const level = Math.min(Math.max(block.level ?? 1, 1), 6);
      return `${'#'.repeat(level)} ${renderRuns(ctx, block.runs)}`;
    }
    case 'paragraph':
      return renderRuns(ctx, block.runs);
    case 'list':
      return renderListItems(ctx, block, 0);
    case 'table':
      return renderTable(ctx, block);
    case 'image':
      return `![${block.alt ?? ''}](${block.src ?? ''})`;
    case 'divider':
      return '---';
    case 'pagebreak':
      return '<!-- pagebreak -->';
    case 'section': {
      const parts: string[] = [];
      if (block.title) {
        const level = Math.min(2 + depth, 6);
        parts.push(`${'#'.repeat(level)} ${block.title}`);
      }
      for (const child of block.children ?? []) parts.push(renderBlock(ctx, child, depth + 1));
      return parts.filter(Boolean).join('\n\n');
    }
    case 'clause': {
      const label = [block.number, block.title].filter(Boolean).join(' ');
      const head = label ? `**${label}.** ` : '';
      const parts: string[] = [`${head}${renderRuns(ctx, block.runs)}`.trim()];
      for (const child of block.children ?? []) parts.push(renderBlock(ctx, child, depth + 1));
      return parts.filter(Boolean).join('\n\n');
    }
    case 'fieldAnchor':
      return block.field ? fieldPlaceholder(ctx, block.field) : '';
    case 'embed': {
      const target = block.href ?? block.src ?? '';
      return `[${block.title ?? target}](${target})`;
    }
    default: {
      // Unknown block type (forward compatibility): render its text if any.
      return renderRuns(ctx, block.runs);
    }
  }
}

function yamlEscape(value: string): string {
  return JSON.stringify(value);
}

/**
 * Project a document to Markdown — the LLM ingestion path. A trivial tree
 * walk by design (spec §3.2): no parsing, no OCR, no heuristics.
 */
export function toMarkdown(doc: XodocDocument, opts: MarkdownOptions = {}): string {
  const ctx: Ctx = {
    fields: new Map((doc.fields?.fields ?? []).map((f) => [f.id, f])),
    fieldValues: opts.fieldValues !== false,
  };
  const body = doc.content.blocks
    .map((b) => renderBlock(ctx, b, 0))
    .filter((s) => s.length > 0)
    .join('\n\n');

  if (opts.frontmatter === false) return `${body}\n`;

  const fm: string[] = ['---'];
  fm.push(`xodoc: ${yamlEscape(doc.manifest.xodoc)}`);
  fm.push(`id: ${yamlEscape(doc.manifest.id)}`);
  fm.push(`class: ${doc.manifest.class}`);
  if (doc.manifest.title) fm.push(`title: ${yamlEscape(doc.manifest.title)}`);
  if (doc.ai?.classification?.docType) fm.push(`docType: ${yamlEscape(doc.ai.classification.docType)}`);
  if (doc.ai?.classification?.jurisdiction) fm.push(`jurisdiction: ${yamlEscape(doc.ai.classification.jurisdiction)}`);
  if (doc.ai?.summary?.short) fm.push(`summary: ${yamlEscape(doc.ai.summary.short)}`);
  fm.push('---');
  return `${fm.join('\n')}\n\n${body}\n`;
}
