/**
 * @xodoc/render — projections of a XODOC document.
 *
 * Phase 0 ships the two renderers that prove the format: Markdown (the
 * LLM ingestion path — a trivial tree walk) and self-contained themed
 * HTML. The PDF (Chromium print pipeline) and DOCX renderers arrive in
 * later phases per the build plan.
 */

export { toMarkdown } from './markdown.js';
export type { MarkdownOptions } from './markdown.js';
export { toHtml } from './html.js';
export type { HtmlOptions } from './html.js';
