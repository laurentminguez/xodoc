/**
 * @xodoc/mcp — the XODOC Model Context Protocol server.
 *
 * Serves any .xodoc container to AI agents as MCP tools: document listing,
 * outline, Markdown reads, text search, field inventory, advisory AI
 * metadata, and integrity/audit verification. This is the "connect to the
 * document" half of the format: an agent doesn't just read an XODOC, it
 * queries one.
 */
export { buildServer } from './server.js';
export { DocumentRegistry, trustStatus } from './registry.js';
export type { LoadedDocument, TrustStatus } from './registry.js';
export { outline, searchBlocks, fieldsOverview, blockOwnText } from './projections.js';
export type { OutlineEntry, SearchHit, FieldOverview } from './projections.js';
