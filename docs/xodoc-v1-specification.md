XODOC
The Universal Smart Document Format
Container & File Format Specification — v1.0 Draft
Prepared for: Josh / Aeriox Development Team
Prepared by: Laurent Minguez — Laurent & Partners
August 2026 — Confidential

# Table of Contents

# 1. Executive Summary
XODOC is a new document file format (.xodoc) designed to be the first truly universal, AI-native document. Where PDF is presentation-first (the layout is the truth and the data is trapped inside it), XODOC is data-first: the document is structured JSON at its core, and every visual representation — PDF, DOCX, HTML, Markdown — is generated deterministically from that structure. Conversion stops being lossy extraction and becomes simple rendering.
Every XODOC carries four integrated layers in a single portable file: (1) structured content, (2) an interactive field layer equivalent to PDF AcroForms but richer, (3) an AI layer containing machine-readable self-description, summaries, embeddings, and prompt hints, and (4) a cryptographic signature and audit layer. The result is a document that any human can read beautifully, any application can render, any LLM can understand instantly without OCR or parsing, and any signing workflow can execute.
XODOC is designed to launch as the native format underneath XOsign.ai. XOsign becomes the reference implementation of the standard — the killer app that generates .xodoc files — while every export remains fully compatible with the PDF/DOCX world users already live in. Users never have to bet on the format to benefit from it.
## 1.1 Design Goals
- Universal: one file converts cleanly to PDF, DOCX, HTML, Markdown, and plain text with no loss of content.
- AI-native: an LLM can read, summarize, fill, validate, and transform an XODOC with zero preprocessing.
- Interactive: first-class form fields, validation, conditional logic, and signature blocks.
- Faithful: a PDF imported into XODOC can render pixel-identically to the original (Wrapped mode, Section 8).
- Verifiable: built-in provenance, hashing, and signature audit trail.
- Simple: a competent developer can write a basic XODOC reader in a day. The core is a ZIP of JSON.
## 1.2 What Exists Today (and Why It Falls Short)

| Format | Strength | Fatal Gap |
|---|---|---|
| PDF / AcroForm | Fixed layout, fields, signing | Data trapped; lossy extraction; LLMs need OCR/parsing |
| DOCX (OOXML) | Editable, structured XML | Verbose XML; poor LLM ingestion; weak field logic |
| Markdown / MDX | LLMs love it; simple | No fields, no layout control, no signatures |
| HTML | Universal rendering | No container standard; no fields/audit as a file |
| Notion / ProseMirror JSON | Data-first blocks | App-internal; not a portable file standard |

No existing format combines structured data, form logic, AI metadata, provenance, and multi-format rendering in one portable file. That combination is the XODOC opportunity.

# 2. Container Format
An .xodoc file is a ZIP archive (the same proven approach as DOCX, XLSX, and EPUB) with a defined internal structure. This gives us universal tooling, compression, streaming reads, and the ability to embed binary assets alongside JSON.
document.xodoc  (ZIP archive)
├── manifest.json        Required. Format version, doc class, file inventory, hashes
├── content.json         Required. The structured document tree (blocks)
├── fields.json          Optional. Form fields, validation, triggers, signature blocks
├── render.json          Optional. Theme, page setup, typography, layout hints
├── ai.json              Optional. Summaries, classification, embeddings ref, prompt hints
├── audit.json           Optional. Signature events, hashes, provenance chain
├── fidelity/            Optional. Wrapped-mode originals (e.g., original.pdf)
│   └── original.pdf
├── assets/              Optional. Images, fonts, attachments
│   ├── logo.png
│   └── fonts/…
└── exports/             Optional. Cached renders (document.pdf, document.docx)
MIME type: application/vnd.xodoc+zip. Extension: .xodoc. All JSON files are UTF-8. The manifest lists SHA-256 hashes of every member file so any reader can verify integrity before trusting content.
## 2.1 manifest.json
{
"xodoc": "1.0",
"id": "xod_9f2c…",                     // globally unique document id (ULID)
"class": "native" | "wrapped",         // see Section 8
"title": "Residential Purchase Agreement",
"created": "2026-08-12T14:00:00Z",
"modified": "2026-08-12T15:30:00Z",
"generator": "XOsign/2.4",
"language": "en-US",
"files": [
{ "path": "content.json", "sha256": "…" },
{ "path": "fields.json",  "sha256": "…" }
],
"extensions": []                        // forward-compat namespace list
}
# 3. Content Model (content.json)
The document body is a tree of typed blocks — the same architecture proven by Notion, ProseMirror, and Portable Text, but standardized as a portable file. Each block has a stable id (enabling anchored comments, field placement, and partial updates), a type, typed properties, and optional children.
## 3.1 Core Block Types (v1)

| Block Type | Purpose |
|---|---|
| heading | Levels 1–6, with anchor ids |
| paragraph | Rich text runs (bold, italic, underline, links, color) |
| list | Bulleted, numbered, and checklist variants; nestable |
| table | Rows/cells with spans, header rows, column widths |
| image | Reference into assets/, with alt text and sizing |
| divider / pagebreak | Structural separators and pagination control |
| section | Grouping container: numbering scope, repeatable regions |
| clause | Legal-aware block: number, title, body, cross-references |
| fieldAnchor | Inline placeholder binding a fields.json field into the flow |
| embed | Attachment or external reference (URL, file in assets/) |

## 3.2 Example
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
Because text lives in clean runs, exporting to Markdown for LLM ingestion is a trivial tree walk — no parsing, no OCR, no heuristics. This is the property that makes XODOC "LLM-loves-it" by construction.
# 4. Field Layer (fields.json)
The field layer is XODOC’s AcroForm equivalent — but declarative, JSON-native, and wired for conditional logic. Fields are defined once and can be placed either inline in the content flow (fieldAnchor) or positioned absolutely over a wrapped PDF page (overlay placement), which is exactly how e-signature field placement works today.
## 4.1 Field Types (v1)
- text, textarea, number, currency, date, time, email, phone
- checkbox, radioGroup, dropdown, multiSelect
- signature, initials, dateSigned (role-bound, audit-linked)
- attachment (file upload bound into assets/)
- computed (formula over other fields, evaluated at render/fill time)
## 4.2 Field Definition Example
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
This trigger-rule model is intentionally aligned with the Chosen Real Estate forms engine (95 documents, 270+ questions, 80 trigger rules) so existing form logic can migrate into XODOC with minimal translation.
# 5. AI Layer (ai.json)
The AI layer is what makes an XODOC "smart." Every document ships with a machine-readable self-description so any LLM or agent can act on it instantly — no OCR, no chunking guesswork, no schema discovery.
{
"summary": {
"short": "Purchase agreement for 123 Main St between …",
"long":  "…",
"generatedBy": "claude-sonnet-4-6", "at": "2026-08-12T15:00:00Z" },
"classification": {
"docType": "real_estate.purchase_agreement",
"jurisdiction": "US-FL", "confidence": 0.97 },
"entities": [
{ "type": "party", "role": "buyer", "value": "…" },
{ "type": "property", "value": "123 Main St, Jupiter, FL" },
{ "type": "deadline", "value": "2026-09-01", "blockRef": "b41" }
],
"promptHints": {
"fillGuidance": "Buyer fields require legal names as on ID…",
"riskFlags": ["b17: non-standard inspection waiver"] },
"embeddings": { "model": "voyage-3", "ref": "assets/embeddings.bin",
"granularity": "block" },
"conversationLog": []   // optional: AI interactions with this document
}
- summary / classification: instant document understanding for search, routing, and dashboards.
- entities: extracted parties, dates, amounts, obligations — each linked to a block id for provenance.
- promptHints: the document tells the AI how to help with it. This is the signature XODOC idea: documents that carry their own instructions.
- embeddings: optional per-block vectors enabling instant semantic search across a library of XODOCs without re-embedding.
Everything in ai.json is advisory metadata, never the source of truth. Content and fields remain authoritative; the AI layer can always be regenerated from them.
# 6. Render Layer (render.json)
Rendering hints keep visual output consistent across targets without polluting the content model. A theme defines typography, colors, spacing, and page geometry. The same content renders to A4 or Letter PDF, responsive HTML, or DOCX styles from a single theme definition. Themes are swappable: rebrand every document a firm has ever issued by changing one file.
{
"theme": {
"fonts": { "body": "Inter", "heading": "Inter", "mono": "JetBrains Mono" },
"colors": { "primary": "#1F3557", "accent": "#2E5C9E" },
"page": { "size": "LETTER", "margins": [72, 72, 72, 72] },
"brand": { "logo": "assets/logo.png", "letterhead": true }
},
"overrides": [ { "blockRef": "b1", "align": "center" } ]
}
# 7. Signature & Audit Layer (audit.json)
XODOC records provenance and signing events as an append-only, hash-chained log inside the container. Each event includes the SHA-256 of the document state at that moment, so any tampering after signature is detectable by any reader.
{
"chain": [
{ "seq": 1, "event": "created",  "at": "…", "actor": "laurent@…",
"docHash": "…" },
{ "seq": 2, "event": "sent",     "to": "buyer@…", "docHash": "…" },
{ "seq": 3, "event": "signed",   "role": "buyer", "field": "buyer_sig",
"ip": "…", "userAgent": "…", "method": "drawn",
"docHash": "…", "prevHash": "…" }
],
"certificates": []   // optional PKI / eIDAS-style attachments
}
For legal execution, the exported PDF remains the court-friendly artifact (with a certificate page generated from audit.json), while the .xodoc remains the living master record. ESIGN/UETA compliance requirements apply to the workflow around the format; the format itself is designed to make that evidence trail native rather than bolted on.
# 8. Document Classes: Native vs. Wrapped
This section answers the key conversion question directly: can a PDF become an XODOC that looks exactly like the original? Yes — by supporting two document classes, declared in manifest.json.
## 8.1 Wrapped XODOC (pixel-perfect, guaranteed)
- The original PDF is stored untouched in fidelity/original.pdf and is used as the render source. Visual fidelity is 100% by definition — the viewer displays the original bytes.
- AI extraction produces a parallel content.json (text, tables, structure) and detected fields, each mapped to page coordinates. The document is now fully searchable, LLM-readable, and fillable.
- Fields placed on a wrapped document use overlay placement (page + x/y/w/h) — identical to today’s e-signature model, so XOsign’s existing field-placement UX transfers directly.
- Exports: to PDF (original + flattened field values + certificate page), to DOCX/HTML/Markdown (from the extracted structured layer, clearly marked as reconstruction).
## 8.2 Native XODOC (born structured, or promoted)
- Content authored as blocks, or reconstructed from an import. Fully editable, reflowable, theme-able, and deterministic to render.
- Import reconstruction quality: for standard business documents (contracts, letters, reports), reconstruction is visually near-identical. For complex designed layouts (brochures, magazine-style), it is close but not pixel-guaranteed — which is why Wrapped is the default import mode.
## 8.3 Promotion Path
A wrapped XODOC can be promoted to native progressively: the system reconstructs the document section by section, presents a visual diff against the original PDF (rendered side by side and pixel-compared), and promotes each section only when the match score clears a threshold or the user approves. This gives users the best of both worlds: perfect fidelity today, full editability when it is proven safe.
## 8.4 Conversion Matrix

| Conversion | Method | Fidelity |
|---|---|---|
| PDF → XODOC (wrapped) | Embed original + AI extraction layer | Pixel-perfect (original preserved) |
| PDF → XODOC (native) | AI layout reconstruction to blocks | Near-identical; not guaranteed |
| DOCX → XODOC | OOXML tree mapped to blocks (deterministic) | Very high; styles mapped to theme |
| XODOC → PDF | Layout engine render (or original, if wrapped) | Deterministic |
| XODOC → DOCX | Blocks mapped to OOXML via docx pipeline | Deterministic |
| XODOC → HTML | Direct tree render + theme CSS | Deterministic |
| XODOC → Markdown | Tree walk (the LLM ingestion path) | Content-complete |

# 9. Universal Carrier Strategy: XODOC Works Everywhere
A file format only becomes a universal source of truth if it opens everywhere people already work — Adobe, Word, browsers, LLMs — without asking anyone to install anything. XODOC achieves this through hybrid carriers: standards-compliant host files that render perfectly in mainstream applications while carrying the full .xodoc container inside them.
## 9.1 Proven Precedents
- Adobe Illustrator (.ai): every .ai file is PDF-compatible — any PDF viewer opens it, while Illustrator reads the full editable artwork embedded within. A billion-dollar product built on exactly this pattern.
- LibreOffice Hybrid PDF: a normal PDF with the editable ODF document embedded inside; viewers see a PDF, LibreOffice reopens it fully editable.
- Factur-X / ZUGFeRD (EU e-invoicing standard): a human-readable PDF with machine-readable XML legally embedded in the same file, processed at massive scale across Europe. PDF embedded-file attachments are part of the official PDF specification (and required in PDF/A-3) — this is standards-compliant, not a polyglot hack.
## 9.2 XODOC Carrier Forms

| Carrier | Opens In | Mechanism |
|---|---|---|
| Pure .xodoc | XOsign, any XODOC-aware tool, LLMs/agents (ZIP of JSON) | Canonical container — the source of truth |
| PDF carrier (.pdf) | Adobe, Preview, browsers, phones — everywhere | Deterministic PDF render + full .xodoc container embedded as a spec-legal PDF attachment |
| DOCX carrier (.docx) | Word, Google Docs, Pages | Deterministic DOCX render + container embedded as an OOXML custom part |
| Web link | Any browser, no install | Hosted viewer serving HTML projection with fill/sign surface |
| Markdown projection | LLMs, agents, search pipelines | Tree-walk export; ai.json travels alongside for instant comprehension |

## 9.3 The Integrity Rule
In every carrier, the embedded container is authoritative and the visible render is a projection. The manifest binds them: it records the SHA-256 of the render at generation time, and the render carries the container id and content hash in its metadata. Any XODOC reader can therefore detect instantly whether a visible layer was modified outside the system — the document cannot silently fork from its own truth. Round-trip flow: a Word user edits the DOCX carrier normally; on re-import, XOsign diffs the visible layer against the container, reconciles changes into content.json, appends an audit event, and regenerates the render hash.
## 9.4 What This Means for Adoption
Recipients never need to know XODOC exists. They receive what looks like a normal PDF or Word document and it behaves exactly as expected. The moment the file touches an XODOC-aware surface — XOsign, a plugin, an AI agent — the smart layer unlocks: fields, logic, entities, audit chain, instant LLM comprehension. Positioning statement: every XODOC is also a perfect PDF; every PDF can become an XODOC. Zero-friction distribution is the wedge that lets a new format win.
# 10. Reference Implementation (for Josh / Aeriox)
Recommended architecture, aligned to the existing stack (Supabase, Next.js/Vercel, Claude API, Make.com):
## 9.1 Components
- @xodoc/core (TypeScript, open-sourceable): container read/write (JSZip), JSON Schema validation for all five JSON files, block-tree utilities, hash/verify. This package IS the standard.
- @xodoc/render: renderers — HTML (direct), PDF (Chromium/Puppeteer print pipeline from the HTML render for v1; dedicated layout engine later), DOCX (docx npm), Markdown (tree walk).
- @xodoc/import: PDF wrapper (pdf.js text/coords extraction + Claude structuring pass + field detection), DOCX importer (mammoth/OOXML walk). Import always produces wrapped class for PDFs by default.
- @xodoc/ai: Claude API pipeline for summary, classification, entity extraction, prompt hints, and the promotion (reconstruction + visual diff) workflow. Use the Haiku→Sonnet→Opus cost-cascade pattern already built for the Christ-Content Gate.
- Viewer/editor (Next.js): wrapped-PDF viewer with field overlay (the XOsign signing surface), native block editor (TipTap/ProseMirror mapped 1:1 to the block model), theme picker, export menu.
- Storage: Supabase Storage for .xodoc blobs; Postgres tables mirroring manifest + ai.json for search/dashboards; RLS by organization and role.
## 9.2 JSON Schemas
Every JSON file in the container is governed by a published JSON Schema (schemas.xodoc.org/1.0/…). Validation is mandatory in @xodoc/core on both read and write. Unknown properties are preserved, not stripped — forward compatibility by default.
# 11. Phased Build Plan

| Phase | Scope | Outcome |
|---|---|---|
| Phase 0 (2–3 wks) | Container spec freeze, JSON Schemas, @xodoc/core read/write/verify, Markdown + HTML export | A real .xodoc file exists; LLM path proven |
| Phase 1 (4–6 wks) | PDF wrapped import (extraction + field detection), overlay viewer, PDF export with flatten + certificate page + embedded container (PDF carrier) | Any PDF becomes a smart XODOC, pixel-perfect |
| Phase 2 (4–6 wks) | Field engine (validation, roles, rules), signing flow + audit chain, DOCX import/export, ai.json pipeline | XOsign runs on XODOC end-to-end |
| Phase 3 | Native editor, promotion workflow, themes, embeddings search, public spec + @xodoc/core open-source release | XODOC as a standard, XOsign as reference app |

# 12. Open Questions & Decisions Needed
- Naming/trademark: clear "XODOC" for Class 9/42 before public launch (lesson learned from the Xact/Xactware matter).
- Open standard vs. proprietary: recommendation is open spec + open core library, proprietary cloud services (import AI, signing, promotion). Formats win by adoption.
- PDF render engine v1: Chromium print pipeline (fast to ship, slightly heavier) vs. dedicated layout engine (deterministic, more work). Recommend Chromium for v1.
- Embeddings model and storage format for assets/embeddings.bin.
- Legal review of audit chain design against ESIGN/UETA evidence standards.
Next step: review with Josh, lock Phase 0 scope, and freeze the v1.0 JSON Schemas. Once schemas are frozen, XOsign integration work can proceed in parallel with the import pipeline.
