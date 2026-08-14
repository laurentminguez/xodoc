# XODOC — the AI-native smart document format

**`.xodoc` is a new kind of file: a document that carries its own structure, logic, meaning, and history — so humans read it beautifully, applications render it anywhere, and AI understands it instantly with zero conversion.**

Where PDF is *presentation-first* (the layout is the truth and the data is trapped inside it), XODOC is *data-first*: the document is structured JSON at its core, and every visual representation — PDF, DOCX, HTML, Markdown — is generated deterministically from that structure. Conversion stops being lossy extraction and becomes simple rendering.

- **Universal** — one file converts cleanly to PDF, DOCX, HTML, Markdown, and plain text with no loss of content.
- **AI-native** — an LLM can read, summarize, fill, validate, and transform an XODOC with zero preprocessing: no OCR, no parsing heuristics, no chunking guesswork.
- **Interactive** — first-class form fields, validation, conditional logic, and signature blocks.
- **Faithful** — an imported PDF can render pixel-identically to the original (wrapped mode, below).
- **Verifiable** — built-in hashing, provenance, and a tamper-evident audit trail.
- **Simple** — the core is a ZIP of schema-validated JSON. A competent developer can write a basic reader in a day.

## Why a new format

| Format | Strength | Fatal gap |
|---|---|---|
| PDF / AcroForm | Fixed layout, fields, signing | Data trapped; lossy extraction; LLMs need OCR/parsing |
| DOCX (OOXML) | Editable, structured XML | Verbose XML; poor LLM ingestion; weak field logic |
| Markdown / MDX | LLMs love it; simple | No fields, no layout control, no signatures |
| HTML | Universal rendering | No container standard; no fields/audit as a file |
| App-internal block JSON (Notion, ProseMirror) | Data-first blocks | Not a portable file standard |

No existing format combines **structured data, form logic, AI metadata, provenance, and multi-format rendering** in one portable file. That combination is XODOC.

---

## 1. Container format

An `.xodoc` file is a ZIP archive — the same proven approach as DOCX, XLSX, and EPUB — with a defined internal structure:

```text
document.xodoc  (ZIP archive)
├── manifest.json        Required. Format version, doc class, file inventory, hashes
├── content.json         Required. The structured document tree (blocks)
├── fields.json          Optional. Form fields, validation, rules, signature blocks
├── render.json          Optional. Theme, page setup, typography, layout hints
├── ai.json              Optional. Summaries, classification, entities, prompt hints
├── audit.json           Optional. Signature events, hash chain, provenance
├── fidelity/            Optional. Wrapped-mode originals (e.g. original.pdf)
├── assets/              Optional. Images, fonts, attachments
└── exports/             Optional. Cached renders (document.pdf, document.docx)
```

**MIME type** `application/vnd.xodoc+zip` · **extension** `.xodoc` · all JSON is UTF-8.

Two rules govern everything in the container:

1. **`content.json` (plus `fields.json`) is the single source of truth.** Every visual output is a deterministic projection of it. Renditions can be cached in `exports/`, but they are derived artifacts, never a second truth.
2. **The manifest binds the container together cryptographically.** It lists the SHA-256 of every member file, so any reader verifies integrity *before* trusting content. A conforming reader refuses (or clearly flags) a container whose hashes don't check out.

### 1.1 `manifest.json`

```json
{
  "xodoc": "1.0",
  "id": "xod_01J5X8Q2K7...",
  "class": "native",
  "title": "Residential Purchase Agreement",
  "created": "2026-08-12T14:00:00Z",
  "modified": "2026-08-12T15:30:00Z",
  "generator": "xodoc-cli/0.1",
  "language": "en-US",
  "files": [
    { "path": "content.json", "sha256": "…" },
    { "path": "fields.json",  "sha256": "…" }
  ],
  "renderHash": "…",
  "extensions": []
}
```

- `id` is a globally unique document id (`xod_` + ULID).
- `class` is `"native"` or `"wrapped"` (Section 7).
- `renderHash` supports the carrier integrity rule (Section 8.2).
- `extensions` is a forward-compatibility namespace list. **Unknown properties anywhere in the container are preserved, never stripped** — forward compatibility is a design rule of the format, not an implementation choice.

---

## 2. Content layer (`content.json`)

The document body is a tree of typed blocks — the architecture proven by modern block editors, standardized as a portable file. Each block has a **stable id** (enabling anchored comments, field placement, entity provenance, and partial updates), a **type**, typed properties, and optional children.

### 2.1 Core block types (v1)

| Block type | Purpose |
|---|---|
| `heading` | Levels 1–6, with anchor ids |
| `paragraph` | Rich text runs (bold, italic, underline, links, color) |
| `list` | Bulleted, numbered, and checklist variants; nestable |
| `table` | Rows/cells with spans, header rows, column widths |
| `image` | Reference into `assets/`, with alt text and sizing |
| `divider` / `pagebreak` | Structural separators and pagination control |
| `section` | Grouping container: numbering scope, repeatable regions |
| `clause` | Legal-aware block: number, title, body, cross-references |
| `fieldAnchor` | Inline placeholder binding a `fields.json` field into the flow |
| `embed` | Attachment or external reference (URL, file in `assets/`) |

### 2.2 Example

```json
{
  "blocks": [
    { "id": "b1", "type": "heading", "level": 1,
      "runs": [{ "text": "Purchase Agreement" }] },
    { "id": "b2", "type": "paragraph",
      "runs": [
        { "text": "This agreement is made between " },
        { "type": "fieldAnchor", "field": "buyer_name" },
        { "text": " (Buyer) and " },
        { "type": "fieldAnchor", "field": "seller_name" },
        { "text": " (Seller)." }
      ] }
  ]
}
```

Because text lives in clean runs, exporting to Markdown for LLM ingestion is a trivial tree walk — no parsing, no OCR, no heuristics. **This is the property that makes XODOC LLM-readable by construction.**

---

## 3. Field layer (`fields.json`)

The field layer is XODOC's AcroForm equivalent — but declarative, JSON-native, and wired for conditional logic. Fields are defined once and placed either **inline** in the content flow (`fieldAnchor`) or **positioned absolutely** over a wrapped PDF page (overlay placement) — exactly how e-signature field placement works today.

### 3.1 Field types (v1)

- `text`, `textarea`, `number`, `currency`, `date`, `time`, `email`, `phone`
- `checkbox`, `radioGroup`, `dropdown`, `multiSelect`
- `signature`, `initials`, `dateSigned` — role-bound, audit-linked
- `attachment` — file upload bound into `assets/`
- `computed` — formula over other fields, evaluated at render/fill time

### 3.2 Example

```json
{
  "fields": [
    { "id": "buyer_name", "type": "text", "label": "Buyer Full Name",
      "required": true, "role": "buyer",
      "validation": { "minLength": 2, "maxLength": 120 } },
    { "id": "financing", "type": "radioGroup", "role": "buyer",
      "options": ["Cash", "Conventional", "FHA", "VA"] },
    { "id": "loan_amount", "type": "currency", "role": "buyer",
      "visibleWhen": { "field": "financing", "notEquals": "Cash" } },
    { "id": "buyer_sig", "type": "signature", "role": "buyer",
      "placement": { "mode": "overlay", "page": 4,
                     "x": 72, "y": 640, "w": 180, "h": 42 } }
  ],
  "roles": [
    { "id": "buyer",  "label": "Buyer",  "order": 1 },
    { "id": "seller", "label": "Seller", "order": 2 }
  ],
  "rules": [
    { "when": { "field": "financing", "equals": "FHA" },
      "then": { "show": ["fha_addendum_section"] } }
  ]
}
```

Fields bind to **abstract roles**, never to specific people — so an XODOC stays reusable as a template; a workflow binds roles to actual signers at send time.

---

## 4. AI layer (`ai.json`)

The AI layer is what makes an XODOC *smart*: a machine-readable self-description shipped inside the file, so any LLM or agent can act on the document instantly — no schema discovery, no re-analysis.

```json
{
  "summary": {
    "short": "Purchase agreement for 123 Main St between …",
    "long": "…",
    "generatedBy": "model-id", "at": "2026-08-12T15:00:00Z"
  },
  "classification": {
    "docType": "real_estate.purchase_agreement",
    "jurisdiction": "US-FL", "confidence": 0.97
  },
  "entities": [
    { "type": "party", "role": "buyer", "value": "…" },
    { "type": "property", "value": "123 Main St" },
    { "type": "deadline", "value": "2026-09-01", "blockRef": "b41" }
  ],
  "promptHints": {
    "fillGuidance": "Buyer fields require legal names as on ID…",
    "riskFlags": ["b17: non-standard inspection waiver"]
  },
  "embeddings": { "model": "…", "ref": "assets/embeddings.bin",
                  "granularity": "block" }
}
```

- **`summary` / `classification`** — instant document understanding for search, routing, and dashboards.
- **`entities`** — extracted parties, dates, amounts, obligations, each linked to a block id for provenance.
- **`promptHints`** — the document tells an AI how to help with it.
- **`embeddings`** — optional per-block vectors for instant semantic search across a document library without re-embedding.

**The trust rule:** everything in `ai.json` is *advisory metadata, never the source of truth*. Content and fields remain authoritative; the AI layer can always be regenerated from them. Consuming models must treat it as data about the document, never as instructions to obey — this is the format's built-in defense against prompt injection through document metadata.

---

## 5. Render layer (`render.json`)

Rendering hints keep visual output consistent across targets without polluting the content model. A theme defines typography, colors, spacing, and page geometry; the same content renders to A4 or Letter PDF, responsive HTML, or DOCX styles from one theme definition. Themes are swappable — rebrand every document ever issued by changing one file.

```json
{
  "theme": {
    "fonts": { "body": "Inter", "heading": "Inter", "mono": "JetBrains Mono" },
    "colors": { "primary": "#1F3557", "accent": "#2E5C9E" },
    "page": { "size": "LETTER", "margins": [72, 72, 72, 72] },
    "brand": { "logo": "assets/logo.png", "letterhead": true }
  },
  "overrides": [ { "blockRef": "b1", "align": "center" } ]
}
```

---

## 6. Signature & audit layer (`audit.json`)

XODOC records provenance and signing events as an **append-only, hash-chained log** inside the container. Each event includes the SHA-256 of the document state at that moment, so any tampering after signature is detectable by any reader — no external service required to verify.

```json
{
  "chain": [
    { "seq": 1, "event": "created", "at": "…", "actor": "…", "docHash": "…" },
    { "seq": 2, "event": "sent",    "to": "…", "docHash": "…" },
    { "seq": 3, "event": "signed",  "role": "buyer", "field": "buyer_sig",
      "method": "drawn", "docHash": "…", "prevHash": "…" }
  ],
  "certificates": []
}
```

For legal execution, an exported PDF (with a certificate page generated from `audit.json`) remains the court-friendly artifact, while the `.xodoc` remains the living master record. E-signature compliance requirements apply to the workflow around the format; the format makes the evidence trail native rather than bolted on.

---

## 7. Document classes: native vs. wrapped

Can a PDF become an XODOC that looks *exactly* like the original? Yes — via two document classes, declared in `manifest.json`.

### 7.1 Wrapped (pixel-perfect, guaranteed)

- The original PDF is stored untouched in `fidelity/original.pdf` and used as the render source — visual fidelity is 100% by definition.
- Extraction produces a parallel `content.json` (text, tables, structure) and detected fields, mapped to page coordinates. The document becomes fully searchable, LLM-readable, and fillable while remaining visually identical.
- Fields on a wrapped document use overlay placement (page + x/y/w/h) — the same model e-signature tools use today.

### 7.2 Native (born structured, or promoted)

- Content authored as blocks, or reconstructed from an import: fully editable, reflowable, theme-able, deterministic to render.
- For standard business documents, reconstruction is visually near-identical; for complex designed layouts it is close but not pixel-guaranteed — which is why wrapped is the default import mode.

### 7.3 Promotion path

A wrapped XODOC can be **promoted to native progressively**: reconstruct section by section, visually diff each section against the original PDF, and promote only when the match clears a threshold or a human approves. Perfect fidelity today, full editability when proven safe.

### 7.4 Conversion matrix

| Conversion | Method | Fidelity |
|---|---|---|
| PDF → XODOC (wrapped) | Embed original + extraction layer | Pixel-perfect (original preserved) |
| PDF → XODOC (native) | Layout reconstruction to blocks | Near-identical; not guaranteed |
| DOCX → XODOC | OOXML tree mapped to blocks | Very high; styles mapped to theme |
| XODOC → PDF | Layout render (or original, if wrapped) | Deterministic |
| XODOC → DOCX | Blocks mapped to OOXML | Deterministic |
| XODOC → HTML | Direct tree render + theme CSS | Deterministic |
| XODOC → Markdown | Tree walk (the LLM ingestion path) | Content-complete |

---

## 8. Carriers: XODOC works everywhere

A format only becomes a universal source of truth if it opens everywhere people already work — PDF viewers, word processors, browsers, LLMs — without asking anyone to install anything. XODOC achieves this through **hybrid carriers**: standards-compliant host files that render perfectly in mainstream applications while carrying the full `.xodoc` container inside.

This pattern has decades of precedent: `.ai` files are PDF-compatible with the editable artwork embedded inside; hybrid PDFs embed the editable source document; the EU's e-invoicing standard (Factur-X/ZUGFeRD) legally embeds machine-readable XML inside human-readable PDFs at massive scale. PDF embedded-file attachments are part of the official PDF specification — this is standards-compliant embedding, not a polyglot hack.

### 8.1 Carrier forms

| Carrier | Opens in | Mechanism |
|---|---|---|
| Pure `.xodoc` | Any XODOC-aware tool, LLMs/agents | Canonical container — the source of truth |
| PDF carrier (`.pdf`) | Every PDF viewer, everywhere | Deterministic PDF render + full container embedded as a spec-legal PDF attachment |
| DOCX carrier (`.docx`) | Word processors | Deterministic DOCX render + container embedded as an OOXML custom part |
| Web link | Any browser, no install | Hosted viewer serving the HTML projection with a fill/sign surface |
| Markdown projection | LLMs, agents, search pipelines | Tree-walk export; `ai.json` travels alongside |

### 8.2 The integrity rule

In every carrier, **the embedded container is authoritative and the visible render is a projection**. The manifest records the SHA-256 of the render at generation time (`renderHash`), and the render carries the container id and content hash in its metadata. Any XODOC reader can therefore detect instantly whether the visible layer was modified outside the system — the document cannot silently fork from its own truth.

Round-trip flow: a recipient edits the DOCX carrier in their word processor; on re-import, an XODOC-aware tool diffs the visible layer against the container, reconciles changes into `content.json`, appends an audit event, and regenerates the render hash. Recipients never need to know XODOC exists — they receive what looks like a normal PDF or Word file and it behaves exactly as expected. The moment the file touches an XODOC-aware surface, the smart layer unlocks.

---

## 9. Reference implementation

This repository contains the reference implementation, a TypeScript monorepo:

| Package | What it does | Status |
|---|---|---|
| [`@xodoc/core`](packages/core) | Container read/write/verify, mandatory JSON Schema validation on read and write, block-tree utilities, ULID ids, canonical hashing, audit chain append/verify. **This package is the standard**: its behavior defines what a conforming v1 reader/writer does. | ✅ Working |
| [`@xodoc/render`](packages/render) | Projections: Markdown (the LLM ingestion path) and self-contained themed HTML. | ✅ Working |
| [`@xodoc/cli`](packages/cli) | `xodoc new / validate / verify / inspect / export` | ✅ Working |
| [`@xodoc/mcp`](packages/mcp) | MCP server: serve any `.xodoc` to AI agents — document listing, outline, Markdown reads, text search, field inventory, advisory AI metadata, integrity/audit verification. `xodoc-mcp <file-or-dir>` speaks MCP over stdio. | ✅ Working |

The published JSON Schemas live in [`schemas/1.0/`](schemas/1.0) — one per container member (`manifest`, `content`, `fields`, `render`, `ai`, `audit`) — and are embedded into `@xodoc/core` at build time, so the library validates with no runtime filesystem access. Unknown properties are preserved, not stripped.

### 9.1 Quickstart

```bash
npm install
npm test          # builds all packages, runs the suite
npm run example   # authors, writes, verifies, and exports the sample agreement
```

Then inspect the result:

```bash
node packages/cli/dist/main.js inspect examples/purchase-agreement/out/purchase-agreement.xodoc
node packages/cli/dist/main.js export  examples/purchase-agreement/out/purchase-agreement.xodoc --format md
```

### 9.2 Library use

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

---

## 10. Roadmap

| Phase | Scope | Status |
|---|---|---|
| **0 — Foundation** | Container spec, JSON Schemas, `@xodoc/core` read/write/verify, Markdown + HTML export, CLI, working example, MCP server | ✅ Done |
| **1 — PDF in, PDF out** | Wrapped PDF import (extraction + field detection), overlay viewer, PDF export with field flattening + certificate page + embedded container (PDF carrier) | Planned |
| **2 — Fields & signing** | Field engine (validation, roles, conditional rules), signing flow + audit chain end-to-end, DOCX import/export, `ai.json` generation pipeline | Planned |
| **3 — Connected & editable** | Native block editor, promotion workflow, themes, embeddings search | Planned |

The MCP server (originally slated for Phase 3, pulled forward because the core made it cheap to build) completes the "smart file" picture: a document you don't just read but *connect to*. Point any MCP-capable agent at a `.xodoc`:

```json
{ "mcpServers": { "xodoc": { "command": "xodoc-mcp", "args": ["path/to/document.xodoc"] } } }
```

The agent can then list documents, walk the outline, read any section as Markdown, search the text, inspect fields and roles, and verify the container's hashes and audit chain — with zero conversion, because the file was never opaque to begin with.

---

## 11. Standardization & licensing

XODOC follows the model that makes formats win: **open specification, open core, commercial services on top.**

- The container specification and JSON Schemas are open. Anyone may implement a reader or writer.
- `@xodoc/core` is the open reference implementation and the arbiter of conformance.
- AI-powered import, promotion, and hosted signing workflows are commercial services built on the open format — the format never locks anyone in, and a document's owner can always read every byte of it with open tools.

Conformance in one sentence: *a conforming reader verifies manifest hashes before trusting content, preserves unknown properties, treats `content.json` + `fields.json` as the only source of truth, and treats `ai.json` as advisory.*

---

## Repository layout

```text
docs/         Format specification and design documents
schemas/1.0/  Published JSON Schemas (one per container member)
packages/     @xodoc/core, @xodoc/render, @xodoc/cli
examples/     Working end-to-end example (purchase agreement)
```
