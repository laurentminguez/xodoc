import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { writeXodoc } from '@xodoc/core';
import { buildSampleDoc } from '../../core/test/fixtures.js';
import { DocumentRegistry } from '../src/registry.js';
import { buildServer } from '../src/server.js';

async function connectedClient(registry: DocumentRegistry): Promise<Client> {
  const server = buildServer(registry);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientTransport);
  return client;
}

function loadedRegistry() {
  const registry = new DocumentRegistry();
  const doc = buildSampleDoc();
  const entry = registry.add(writeXodoc(doc), 'memory://sample.xodoc');
  return { registry, entry };
}

function firstText(result: { content?: unknown }): string {
  const content = result.content as Array<{ type: string; text: string }>;
  return content[0].text;
}

describe('@xodoc/mcp', () => {
  it('lists loaded documents with trust status', async () => {
    const { registry, entry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({ name: 'list_documents', arguments: {} });
    const docs = JSON.parse(firstText(result));
    expect(docs).toHaveLength(1);
    expect(docs[0].docId).toBe(entry.id);
    expect(docs[0].trust.integrityOk).toBe(true);
    expect(docs[0].trust.schemaValid).toBe(true);
  });

  it('resolves the single loaded document without a docId', async () => {
    const { registry, entry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({ name: 'get_document', arguments: {} });
    const overview = JSON.parse(firstText(result));
    expect(overview.docId).toBe(entry.id);
    expect(overview.layers.content).toBe(true);
    expect(overview.counts.topLevelBlocks).toBeGreaterThan(0);
  });

  it('serves an outline whose block ids can be read as markdown subtrees', async () => {
    const { registry } = loadedRegistry();
    const client = await connectedClient(registry);
    const outlineResult = await client.callTool({ name: 'get_outline', arguments: {} });
    const { outline } = JSON.parse(firstText(outlineResult));
    expect(outline.length).toBeGreaterThan(0);
    const readResult = await client.callTool({
      name: 'read_document',
      arguments: { blockId: outline[0].blockId },
    });
    expect(firstText(readResult).length).toBeGreaterThan(0);
  });

  it('reads the whole document as markdown with frontmatter', async () => {
    const { registry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({ name: 'read_document', arguments: {} });
    expect(firstText(result)).toContain('---');
  });

  it('search returns hits with block ids and snippets', async () => {
    const { registry } = loadedRegistry();
    const client = await connectedClient(registry);
    const outlineResult = await client.callTool({ name: 'get_outline', arguments: {} });
    const { outline } = JSON.parse(firstText(outlineResult));
    const term = String(outline[0].text).split(/\s+/)[0];
    const result = await client.callTool({ name: 'search', arguments: { query: term } });
    const { hits } = JSON.parse(firstText(result));
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].blockId).toBeTruthy();
    expect(hits[0].snippet.toLowerCase()).toContain(term.toLowerCase());
  });

  it('lists fields with anchors when the document has a field layer', async () => {
    const { registry, entry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({ name: 'list_fields', arguments: {} });
    const payload = JSON.parse(firstText(result));
    expect(payload.docId).toBe(entry.id);
    expect(Array.isArray(payload.fields)).toBe(true);
    if (entry.doc.fields?.fields.length) {
      expect(payload.fields.length).toBe(entry.doc.fields.fields.length);
    }
  });

  it('marks AI metadata as advisory', async () => {
    const { registry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({ name: 'get_ai_metadata', arguments: {} });
    const payload = JSON.parse(firstText(result));
    expect(payload.advisory).toMatch(/never the source of truth/i);
  });

  it('verify reports clean integrity for a freshly written container', async () => {
    const { registry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({ name: 'verify', arguments: {} });
    const payload = JSON.parse(firstText(result));
    expect(payload.integrity.ok).toBe(true);
    expect(payload.validation.valid).toBe(true);
  });

  it('errors clearly for an unknown docId', async () => {
    const { registry } = loadedRegistry();
    const client = await connectedClient(registry);
    const result = await client.callTool({
      name: 'get_document',
      arguments: { docId: 'xod_does_not_exist' },
    });
    expect(result.isError).toBe(true);
    expect(firstText(result)).toContain('list_documents');
  });
});
