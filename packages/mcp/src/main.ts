#!/usr/bin/env node
/**
 * xodoc-mcp — serve .xodoc files to AI agents over the Model Context Protocol.
 *
 *   xodoc-mcp <file.xodoc | directory> [...more]
 *
 * Directories are scanned (non-recursively) for *.xodoc. The server speaks
 * MCP over stdio, so it plugs into any MCP-capable client configuration.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { DocumentRegistry } from './registry.js';
import { buildServer } from './server.js';

function usage(code: number): never {
  console.error('usage: xodoc-mcp <file.xodoc | directory> [...more]');
  process.exit(code);
}

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) usage(args.length ? 0 : 2);

const paths: string[] = [];
for (const arg of args) {
  const st = statSync(arg);
  if (st.isDirectory()) {
    for (const name of readdirSync(arg)) {
      if (name.endsWith('.xodoc')) paths.push(join(arg, name));
    }
  } else {
    paths.push(arg);
  }
}
if (paths.length === 0) {
  console.error('xodoc-mcp: no .xodoc files found in the given paths');
  process.exit(2);
}

const registry = new DocumentRegistry();
for (const path of paths) {
  const entry = registry.add(readFileSync(path), path);
  console.error(
    `xodoc-mcp: loaded ${entry.id} (${entry.doc.manifest.title ?? 'untitled'}) from ${path}` +
      (entry.integrity.ok ? '' : ' [integrity FAILED — see verify tool]'),
  );
}

const server = buildServer(registry);
await server.connect(new StdioServerTransport());
console.error(`xodoc-mcp: serving ${paths.length} document(s) over stdio`);
