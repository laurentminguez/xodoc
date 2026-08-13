import type { Block, Field, Run, Theme, XodocDocument } from '@xodoc/core';
import { isFieldAnchorRun } from '@xodoc/core';

export interface HtmlOptions {
  /** Render filled field values in place of placeholders. Default true. */
  fieldValues?: boolean;
  /** Document title override (defaults to manifest.title). */
  title?: string;
}

interface Ctx {
  doc: XodocDocument;
  fields: Map<string, Field>;
  fieldValues: boolean;
}

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PAGE_SIZES: Record<string, { width: number; height: number }> = {
  LETTER: { width: 612, height: 792 },
  LEGAL: { width: 612, height: 1008 },
  A4: { width: 595, height: 842 },
  A5: { width: 420, height: 595 },
};

function mimeFor(path: string): string {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return (
    {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      webp: 'image/webp',
    }[ext] ?? 'application/octet-stream'
  );
}

/**
 * Resolve an assets/ path to a data: URI when the bytes are present in the
 * container, so the exported HTML is fully self-contained. Falls back to
 * the raw path for externally-materialized assets.
 */
function assetSrc(ctx: Ctx, path: string): string {
  const bytes = ctx.doc.attachments.get(path);
  if (!bytes) return esc(path);
  return `data:${mimeFor(path)};base64,${Buffer.from(bytes).toString('base64')}`;
}

function fieldHtml(ctx: Ctx, fieldId: string): string {
  const field = ctx.fields.get(fieldId);
  const label = field?.label ?? fieldId;
  const filled =
    ctx.fieldValues && field && field.value !== undefined && field.value !== null && field.value !== '';
  if (filled) {
    return `<span class="field filled" data-field="${esc(fieldId)}">${esc(String(field.value))}</span>`;
  }
  return `<span class="field empty" data-field="${esc(fieldId)}" title="${esc(label)}">${esc(label)}</span>`;
}

function renderRuns(ctx: Ctx, runs: Run[] | undefined): string {
  return (runs ?? [])
    .map((run) => {
      if (isFieldAnchorRun(run)) return fieldHtml(ctx, run.field);
      let text = esc(run.text);
      if (run.code) text = `<code>${text}</code>`;
      if (run.bold) text = `<strong>${text}</strong>`;
      if (run.italic) text = `<em>${text}</em>`;
      if (run.underline) text = `<u>${text}</u>`;
      if (run.strike) text = `<s>${text}</s>`;
      if (run.color) text = `<span style="color:${esc(run.color)}">${text}</span>`;
      if (run.href) text = `<a href="${esc(run.href)}">${text}</a>`;
      return text;
    })
    .join('');
}

function renderBlock(ctx: Ctx, block: Block): string {
  switch (block.type) {
    case 'heading': {
      const level = Math.min(Math.max(block.level ?? 1, 1), 6);
      return `<h${level} id="${esc(block.id)}">${renderRuns(ctx, block.runs)}</h${level}>`;
    }
    case 'paragraph':
      return `<p id="${esc(block.id)}">${renderRuns(ctx, block.runs)}</p>`;
    case 'list': {
      const style = block.style ?? 'bullet';
      const tag = style === 'number' ? 'ol' : 'ul';
      const items = (block.items ?? [])
        .map((item) => {
          const check =
            style === 'check'
              ? `<input type="checkbox" disabled${item.checked ? ' checked' : ''}> `
              : '';
          const children = (item.children ?? []).map((c) => renderBlock(ctx, c)).join('\n');
          return `<li>${check}${renderRuns(ctx, item.runs)}${children}</li>`;
        })
        .join('\n');
      const cls = style === 'check' ? ' class="checklist"' : '';
      return `<${tag} id="${esc(block.id)}"${cls}>\n${items}\n</${tag}>`;
    }
    case 'table': {
      const rows = block.rows ?? [];
      const headerRows = block.headerRows ?? 1;
      const renderRow = (row: (typeof rows)[number], header: boolean) => {
        const tag = header ? 'th' : 'td';
        const cells = (row.cells ?? [])
          .map((cell) => {
            const span =
              `${cell.colspan && cell.colspan > 1 ? ` colspan="${cell.colspan}"` : ''}` +
              `${cell.rowspan && cell.rowspan > 1 ? ` rowspan="${cell.rowspan}"` : ''}` +
              `${cell.align ? ` style="text-align:${cell.align}"` : ''}`;
            const inner = [
              cell.runs?.length ? renderRuns(ctx, cell.runs) : '',
              ...(cell.blocks ?? []).map((b) => renderBlock(ctx, b)),
            ]
              .filter(Boolean)
              .join('\n');
            return `<${tag}${span}>${inner}</${tag}>`;
          })
          .join('');
        return `<tr>${cells}</tr>`;
      };
      const head = rows.slice(0, headerRows).map((r) => renderRow(r, true)).join('\n');
      const body = rows.slice(headerRows).map((r) => renderRow(r, false)).join('\n');
      return `<table id="${esc(block.id)}">${head ? `<thead>\n${head}\n</thead>` : ''}<tbody>\n${body}\n</tbody></table>`;
    }
    case 'image': {
      const size =
        `${block.width ? ` width="${block.width}"` : ''}` + `${block.height ? ` height="${block.height}"` : ''}`;
      return `<img id="${esc(block.id)}" src="${block.src ? assetSrc(ctx, block.src) : ''}" alt="${esc(block.alt ?? '')}"${size}>`;
    }
    case 'divider':
      return '<hr>';
    case 'pagebreak':
      return '<div class="pagebreak"></div>';
    case 'section': {
      const title = block.title ? `<h2 class="section-title">${esc(block.title)}</h2>` : '';
      const children = (block.children ?? []).map((c) => renderBlock(ctx, c)).join('\n');
      return `<section id="${esc(block.id)}">${title}\n${children}\n</section>`;
    }
    case 'clause': {
      const label = [block.number, block.title].filter(Boolean).join(' ');
      const head = label ? `<strong class="clause-label">${esc(label)}.</strong> ` : '';
      const children = (block.children ?? []).map((c) => renderBlock(ctx, c)).join('\n');
      return `<div class="clause" id="${esc(block.id)}"><p>${head}${renderRuns(ctx, block.runs)}</p>${children}</div>`;
    }
    case 'fieldAnchor':
      return `<p id="${esc(block.id)}">${block.field ? fieldHtml(ctx, block.field) : ''}</p>`;
    case 'embed': {
      const target = block.href ?? block.src ?? '';
      return `<p id="${esc(block.id)}"><a href="${esc(target)}">${esc(block.title ?? target)}</a></p>`;
    }
    default:
      return block.runs?.length ? `<p id="${esc(block.id)}">${renderRuns(ctx, block.runs)}</p>` : '';
  }
}

function themeCss(theme: Theme | undefined): string {
  const fonts = theme?.fonts ?? {};
  const colors = theme?.colors ?? {};
  const size = theme?.page?.size ?? 'LETTER';
  const page = typeof size === 'string' ? (PAGE_SIZES[size] ?? PAGE_SIZES.LETTER!) : size;
  const [mt, mr, mb, ml] = theme?.page?.margins ?? [72, 72, 72, 72];
  const lineHeight = theme?.spacing?.lineHeight ?? 1.55;
  return `
:root {
  --font-body: ${fonts.body ?? 'Georgia, serif'};
  --font-heading: ${fonts.heading ?? fonts.body ?? 'Georgia, serif'};
  --font-mono: ${fonts.mono ?? 'ui-monospace, monospace'};
  --color-primary: ${colors.primary ?? '#1a1a1a'};
  --color-accent: ${colors.accent ?? '#2E5C9E'};
  --color-text: ${colors.text ?? '#222222'};
  --color-background: ${colors.background ?? '#ffffff'};
}
html { background: #f0f0f2; }
body {
  margin: 0 auto;
  padding: ${mt}pt ${mr}pt ${mb}pt ${ml}pt;
  max-width: ${page.width}pt;
  box-sizing: border-box;
  background: var(--color-background);
  color: var(--color-text);
  font-family: var(--font-body);
  line-height: ${lineHeight};
}
h1, h2, h3, h4, h5, h6 { font-family: var(--font-heading); color: var(--color-primary); line-height: 1.25; }
a { color: var(--color-accent); }
code { font-family: var(--font-mono); background: rgba(127,127,127,.12); padding: 0 .25em; border-radius: 3px; }
table { border-collapse: collapse; width: 100%; margin: 1em 0; }
th, td { border: 1px solid #c9c9cf; padding: .45em .6em; text-align: left; vertical-align: top; }
th { background: rgba(127,127,127,.10); }
hr { border: 0; border-top: 1px solid #c9c9cf; margin: 1.5em 0; }
ul.checklist { list-style: none; padding-left: 1.2em; }
.clause { margin: .8em 0; }
.clause-label { color: var(--color-primary); }
.field { border-bottom: 1.5px solid var(--color-accent); padding: 0 .25em; }
.field.empty { color: var(--color-accent); background: rgba(46,92,158,.07); font-style: italic; }
.field.filled { font-weight: 600; }
.brand-logo { max-height: 48pt; margin-bottom: 1.5em; }
.pagebreak { break-after: page; }
@media print {
  html { background: none; }
  body { max-width: none; }
  @page { size: ${page.width}pt ${page.height}pt; margin: ${mt}pt ${mr}pt ${mb}pt ${ml}pt; }
}
`.trim();
}

/**
 * Project a document to a single self-contained HTML file: semantic markup
 * from the block tree, theme from render.json, container images embedded
 * as data: URIs. This render is a PROJECTION — the container remains the
 * source of truth (spec §9.3).
 */
export function toHtml(doc: XodocDocument, opts: HtmlOptions = {}): string {
  const ctx: Ctx = {
    doc,
    fields: new Map((doc.fields?.fields ?? []).map((f) => [f.id, f])),
    fieldValues: opts.fieldValues !== false,
  };
  const title = opts.title ?? doc.manifest.title ?? 'XODOC document';
  const brand = doc.render?.theme?.brand;
  const letterhead =
    brand?.letterhead && brand.logo
      ? `<img class="brand-logo" src="${assetSrc(ctx, brand.logo)}" alt="">\n`
      : '';
  const body = doc.content.blocks.map((b) => renderBlock(ctx, b)).join('\n');
  return `<!doctype html>
<html lang="${esc(doc.manifest.language ?? 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="@xodoc/render">
<meta name="xodoc-id" content="${esc(doc.manifest.id)}">
<title>${esc(title)}</title>
<style>
${themeCss(doc.render?.theme)}
</style>
</head>
<body>
${letterhead}${body}
</body>
</html>
`;
}
