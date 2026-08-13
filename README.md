# XODOC — the universal smart document format

`.xodoc` is a document format that is **data-first** where PDF is
presentation-first: the document is structured JSON at its core, and every
visual representation — PDF, DOCX, HTML, Markdown — is generated
deterministically from that structure. Conversion stops being lossy
extraction and becomes simple rendering.

Every XODOC carries four integrated layers in one portable file:

1. **Structured content** — a tree of typed blocks (`content.json`)
2. **Interactive fields** — an AcroForm equivalent with roles, validation,
   and conditional logic (`fields.json`)
3. **AI self-description** — summary, classification, entities, prompt
   hints, optional embeddings (`ai.json`, always advisory, never the truth)
4. **Signature & audit** — an append-only, hash-chained provenance log
   (`audit.json`)

The container is a ZIP of schema-validated JSON (the same proven approach
as DOCX and EPUB). The manifest lists the SHA-256 of every member, so any
reader verifies integrity before trusting content.

```text
document.xodoc  (ZIP archive)
├── manifest.json        Required. Format version, doc class, file inventory, hashes
├── content.json         Required. The structured document tree (blocks)
├── fields.json          Optional. Form fields, validation, rules, signature blocks
├── render.json          Optional. Theme, page setup, typography
├── ai.json              Optional. Summaries, classification, embeddings ref, prompt hints
├── audit.json           Optional. Signature events, hash chain, provenance
├── fidelity/            Optional. Wrapped-mode originals (e.g. original.pdf)
├── assets/              Optional. Images, fonts, attachments
└── exports/             Optional. Cached renders
```

MIME type `application/vnd.xodoc+zip` · extension `.xodoc` · spec in
[`docs/xodoc-v1-specification.md`](docs/xodoc-v1-specification.md).

## Packages

| Package | What it does |
|---|---|
| [`@xodoc/core`](packages/core) | Container read/write/verify, JSON Schema validation (mandatory on read and write), block-tree utilities, ULID ids, canonical hashing, audit chain. **This package is the standard.** |
| [`@xodoc/render`](packages/render) | Projections: Markdown (the LLM ingestion path) and self-contained themed HTML. PDF (Chromium print) and DOCX renderers arrive in later phases. |
| [`@xodoc/cli`](packages/cli) | `xodoc new / validate / verify / inspect / export`. |

The published JSON Schemas live in [`schemas/1.0/`](schemas/1.0) and are
embedded into `@xodoc/core` at build time (`npm run gen:schemas`), so the
library validates with no runtime filesystem access.

## Quickstart

```bash
npm install
npm test          # builds all packages, runs the suite
npm run example   # authors, writes, verifies, and exports the sample agreement
```

Then look at `examples/purchase-agreement/out/`:

```bash
node packages/cli/dist/main.js inspect examples/purchase-agreement/out/purchase-agreement.xodoc
node packages/cli/dist/main.js export  examples/purchase-agreement/out/purchase-agreement.xodoc --format md
```

Library use:

```ts
import { createXodoc, writeXodoc, readXodoc } from '@xodoc/core';
import { toMarkdown } from '@xodoc/render';

const doc = createXodoc({
  title: 'Hello',
  blocks: [{ id: 'b1', type: 'heading', level: 1, runs: [{ text: 'Hello' }] }],
});
const bytes = writeXodoc(doc);            // schema-validated, hashed, deterministic
const { doc: back } = readXodoc(bytes);   // integrity-verified before trusting content
console.log(toMarkdown(back));            // the LLM path: a trivial tree walk
```

## Design rules the code enforces

- **Validation is mandatory** on both read and write; unknown properties
  are preserved, never stripped (forward compatibility by default).
- **A reader verifies before trusting**: member hashes are checked against
  the manifest on read; a silently swapped member throws.
- **The writer is deterministic**: the same document produces the same
  bytes, which is what makes carrier render-hash binding meaningful.
- **Advisory layers stay advisory**: `ai.json` never participates in the
  document-state hash; content and fields are the truth.
- **Fields bind to roles, not people**, so every document doubles as a
  reusable template.

## Roadmap (per spec §11)

| Phase | Scope | Status |
|---|---|---|
| **0** | Container spec, JSON Schemas, core read/write/verify, Markdown + HTML export | **This repo, now** |
| 1 | Wrapped-PDF import (extraction + field detection), overlay viewer, PDF export with certificate page + embedded container (PDF carrier) | next |
| 2 | Field engine (validation, roles, rules at fill time), signing flow + audit chain end-to-end, DOCX import/export, ai.json pipeline | |
| 3 | Native editor, wrapped→native promotion workflow, themes, embeddings search, public spec release | |

The adapter that plugs XODOC into an existing signing engine, and the
Learning Engine (template fingerprinting, correction capture, eval corpus),
are specified in
[`docs/xodoc-addendum-a-adapter-and-learning-engine.md`](docs/xodoc-addendum-a-adapter-and-learning-engine.md).

## License

Proprietary — all rights reserved. (The open-spec / open-core decision is
tracked in spec §12 and deliberately not made yet.)
