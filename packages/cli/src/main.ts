#!/usr/bin/env node
/**
 * xodoc — command-line tool for XODOC files.
 *
 *   xodoc new      [-o file] [--title T]   create a starter document
 *   xodoc validate <file>                  schema + integrity check (exit 1 on failure)
 *   xodoc verify   <file>                  integrity report only
 *   xodoc inspect  <file>                  human-readable summary
 *   xodoc export   <file> --format md|html [-o out]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  createXodoc,
  readXodoc,
  verifyXodoc,
  writeXodoc,
  verifyAuditChain,
  walkBlocks,
  type XodocDocument,
} from '@xodoc/core';
import { toHtml, toMarkdown } from '@xodoc/render';

function usage(code: number): never {
  console.log(
    `usage:
  xodoc new      [-o file.xodoc] [--title "Title"]
  xodoc validate <file.xodoc>
  xodoc verify   <file.xodoc>
  xodoc inspect  <file.xodoc>
  xodoc export   <file.xodoc> --format md|html [-o out]`,
  );
  process.exit(code);
}

interface Args {
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): Args {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '-o' || arg === '--out') flags.out = argv[++i] ?? '';
    else if (arg === '--format') flags.format = argv[++i] ?? '';
    else if (arg === '--title') flags.title = argv[++i] ?? '';
    else if (arg === '--no-frontmatter') flags.noFrontmatter = true;
    else if (arg === '-h' || arg === '--help') usage(0);
    else if (arg.startsWith('-')) {
      console.error(`unknown option: ${arg}`);
      usage(2);
    } else positional.push(arg);
  }
  return { positional, flags };
}

function readDoc(path: string, strict = true) {
  return readXodoc(new Uint8Array(readFileSync(path)), { strict });
}

function cmdNew(args: Args): number {
  const title = typeof args.flags.title === 'string' ? args.flags.title : 'Untitled document';
  const doc = createXodoc({
    title,
    class: 'native',
    language: 'en-US',
    blocks: [
      { id: 'b1', type: 'heading', level: 1, runs: [{ text: title }] },
      { id: 'b2', type: 'paragraph', runs: [{ text: 'Start writing. This document is data-first: every render is a projection of content.json.' }] },
    ],
  });
  const out = typeof args.flags.out === 'string' ? args.flags.out : 'document.xodoc';
  writeFileSync(out, writeXodoc(doc));
  console.log(`created ${out} (${doc.manifest.id})`);
  return 0;
}

function cmdValidate(args: Args): number {
  const file = args.positional[0] ?? usage(2);
  const { integrity, validation } = verifyXodoc(new Uint8Array(readFileSync(file)));
  for (const path of integrity.missing) console.error(`integrity: listed member missing from archive: ${path}`);
  for (const path of integrity.mismatched) console.error(`integrity: hash mismatch: ${path}`);
  for (const path of integrity.unlisted) console.error(`integrity: member not listed in manifest: ${path}`);
  for (const issue of validation.issues) console.error(`schema: [${issue.file}] ${issue.path}: ${issue.message}`);
  const ok = integrity.ok && validation.valid;
  console.log(ok ? 'OK — container verifies and all layers are schema-valid' : 'INVALID');
  return ok ? 0 : 1;
}

function cmdVerify(args: Args): number {
  const file = args.positional[0] ?? usage(2);
  const { integrity } = verifyXodoc(new Uint8Array(readFileSync(file)));
  console.log(JSON.stringify(integrity, null, 2));
  return integrity.ok ? 0 : 1;
}

function describe(doc: XodocDocument): string {
  const lines: string[] = [];
  const m = doc.manifest;
  lines.push(`id:        ${m.id}`);
  lines.push(`title:     ${m.title ?? '(untitled)'}`);
  lines.push(`class:     ${m.class}`);
  lines.push(`format:    xodoc ${m.xodoc}`);
  lines.push(`created:   ${m.created}${m.modified && m.modified !== m.created ? `  (modified ${m.modified})` : ''}`);
  if (m.generator) lines.push(`generator: ${m.generator}`);
  let blockCount = 0;
  for (const _ of walkBlocks(doc.content.blocks)) blockCount++;
  lines.push(`content:   ${blockCount} block(s)`);
  if (doc.fields) {
    const roles = doc.fields.roles?.map((r) => r.id).join(', ');
    lines.push(`fields:    ${doc.fields.fields.length} field(s)${roles ? ` — roles: ${roles}` : ''}${doc.fields.rules?.length ? `, ${doc.fields.rules.length} rule(s)` : ''}`);
  }
  if (doc.ai?.classification?.docType) {
    lines.push(`docType:   ${doc.ai.classification.docType}${doc.ai.classification.jurisdiction ? ` (${doc.ai.classification.jurisdiction})` : ''}`);
  }
  if (doc.ai?.summary?.short) lines.push(`summary:   ${doc.ai.summary.short}`);
  if (doc.audit?.chain.length) {
    const chain = verifyAuditChain(doc);
    lines.push(`audit:     ${doc.audit.chain.length} event(s) — chain ${chain.ok ? 'verifies' : `BROKEN: ${chain.issues.join('; ')}`}`);
    for (const e of doc.audit.chain) {
      lines.push(`           #${e.seq} ${e.event}${e.actor ? ` by ${e.actor}` : ''}${e.role ? ` (${e.role})` : ''} at ${e.at}`);
    }
  }
  const attachments = [...doc.attachments.keys()];
  if (attachments.length) lines.push(`members:   ${attachments.join(', ')}`);
  return lines.join('\n');
}

function cmdInspect(args: Args): number {
  const file = args.positional[0] ?? usage(2);
  const { doc, integrity, validation } = readDoc(file, false);
  console.log(describe(doc));
  console.log(`integrity: ${integrity.ok ? 'ok' : 'FAILED'}   schema: ${validation.valid ? 'valid' : `${validation.issues.length} issue(s)`}`);
  return integrity.ok && validation.valid ? 0 : 1;
}

function cmdExport(args: Args): number {
  const file = args.positional[0] ?? usage(2);
  const format = args.flags.format;
  if (format !== 'md' && format !== 'html') {
    console.error('export requires --format md|html');
    return 2;
  }
  const { doc } = readDoc(file);
  const output =
    format === 'md'
      ? toMarkdown(doc, { frontmatter: !args.flags.noFrontmatter })
      : toHtml(doc);
  if (typeof args.flags.out === 'string' && args.flags.out) {
    writeFileSync(args.flags.out, output);
    console.log(`wrote ${args.flags.out}`);
  } else {
    process.stdout.write(output);
  }
  return 0;
}

const [command, ...rest] = process.argv.slice(2);
const args = parseArgs(rest);
let code: number;
try {
  switch (command) {
    case 'new':
      code = cmdNew(args);
      break;
    case 'validate':
      code = cmdValidate(args);
      break;
    case 'verify':
      code = cmdVerify(args);
      break;
    case 'inspect':
      code = cmdInspect(args);
      break;
    case 'export':
      code = cmdExport(args);
      break;
    default:
      usage(command ? 2 : 0);
  }
} catch (err) {
  console.error((err as Error).message);
  code = 1;
}
process.exit(code);
