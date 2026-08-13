XODOC
Addendum A: XOsign Adapter Mapping & the Learning Engine
Companion to Specification v1.1 — Draft for Aeriox Review
Prepared for: Josh / Aeriox Development Team
Prepared by: Laurent Minguez — Laurent & Partners
August 2026 — Confidential

# Table of Contents

# Part I — XOsign Adapter Mapping Specification
## 1. Purpose
This addendum defines the translation layer between the XODOC container format and the existing XOsign processing pipeline, so that a PDF converted to a wrapped XODOC plugs directly into the current signing engine with no rewrite. It is written as a fill-in document: every table marked [JOSH] requires the actual XOsign schema values. Once completed, this document IS the adapter implementation plan.
## 2. Architecture
PDF upload
|
v
@xodoc/import  ── wraps PDF ──>  document.xodoc
|                                |
|         XOSIGN ADAPTER (new, thin)
|                                |
|    fields.json  <──sync──>  XOsign field tables
|    roles        <──sync──>  XOsign recipient tables
|    audit.json   <──write──  XOsign event stream
|                                |
v                                v
Supabase Storage              Existing signing engine
(.xodoc master)               (runs completely unchanged)
Design rule: during migration, the XOsign database remains the runtime source of truth for the signing engine, and the .xodoc container is the archival source of truth. The adapter keeps them synchronized in both directions and stamps every sync with the container content hash so drift is always detectable. Cut-over to container-first reads happens per-module, later, with zero big-bang risk.
## 3. Field Mapping Table
Map every XOsign field attribute to its fields.json equivalent. Unknown/extra XOsign attributes go into an x-xosign extension namespace inside each field object — nothing is lost, forward compatibility is preserved.

| fields.json (XODOC) | XOsign column [JOSH: confirm] | Notes |
|---|---|---|
| id | field_id / uuid — TBD | Stable across sync; never regenerate |
| type | field_type enum — TBD | Enum translation table required (Sec. 4) |
| label | label / display_name — TBD |  |
| role | recipient_id / role_key — TBD | See roles mapping (Sec. 6) |
| required | is_required — TBD |  |
| placement.page | page_number — TBD | Confirm 0-based vs 1-based |
| placement.x / y / w / h | x, y, width, height — TBD | Units + origin: see Sec. 5 |
| validation | validation_rules JSON — TBD | Map rule-by-rule |
| visibleWhen / rules | conditional_logic — TBD | Trigger-rule translation |
| value (filled) | field_values table — TBD | Written back at completion |

## 4. Field Type Enum Translation

| XODOC type | XOsign type [JOSH] | Gaps / behavior notes |
|---|---|---|
| text / textarea | TBD |  |
| number / currency | TBD | Currency formatting locale? |
| date / dateSigned | TBD | Auto-fill on signature event? |
| checkbox / radioGroup / dropdown | TBD | Option storage format? |
| signature / initials | TBD | Drawn vs typed vs uploaded |
| attachment | TBD | Storage bucket + size limits |
| computed | Likely none — adapter evaluates | Formula engine lives in @xodoc/core |

## 5. Coordinate System Reconciliation
This is the single most common source of subtle bugs in e-signature integrations. The adapter must normalize exactly once, at the boundary, in both directions.
- XODOC standard: PDF points (72/inch), origin TOP-LEFT of the page, y increases downward, dimensions in points.
- [JOSH] XOsign stores: units (points / pixels at N dpi / percentage)? Origin (top-left or PDF-native bottom-left)? Rotation handling for rotated pages?
- Adapter rule: one pure function each way (xodocToXosign, xosignToXodoc), unit-tested against a golden set of placed fields on real documents, including rotated and mixed-size pages.
## 6. Roles & Recipients Mapping

| XODOC concept | XOsign concept [JOSH] | Notes |
|---|---|---|
| roles[].id | recipient role key — TBD | Stable, not the person |
| roles[].order | signing_order — TBD | Sequential vs parallel signing |
| role binding to person | envelope recipient record — TBD | Email/phone binding at send time |
| role permissions | recipient permissions — TBD | View-only, fill, sign, approve |

Key principle: fields.json binds fields to abstract roles; XOsign binds roles to actual people per envelope. The XODOC file stays reusable as a template because it never hard-codes a person.
## 7. Event & Audit Mapping
Every XOsign envelope event appends one entry to audit.json via the adapter. [JOSH] Provide the full event taxonomy; initial mapping:

| XOsign event [JOSH: confirm names] | audit.json event | Payload captured |
|---|---|---|
| envelope created | created | actor, docHash |
| envelope sent | sent | recipient list, channel (email/SMS) |
| viewed / opened | viewed | role, ip, userAgent, timestamp |
| field completed | filled | fieldId, valueHash (not raw value for sensitive) |
| signed | signed | role, fieldId, method, ip, docHash, prevHash |
| declined / voided | declined / voided | reason, actor |
| completed | completed | final docHash, certificate ref |

## 8. Sync Rules & Conflict Handling
- Import direction (container to tables): on upload or template instantiation, adapter writes field rows; container hash stored on the envelope record.
- Editor direction (tables to container): when a user moves/edits fields in the XOsign UI, adapter debounces and rewrites fields.json, bumps manifest.modified, re-hashes.
- Conflict rule: the signing engine tables win during an active envelope; the container wins for templates. Never merge silently — log a reconciliation event.
- Completion: adapter writes final values, appends audit chain, regenerates PDF carrier (render + embedded container), stores .xodoc as the master record.

# Part II — The Learning Engine: How XODOC Gets Smarter With Every PDF
## 9. The Honest Architecture of "Learning"
The vision: upload thousands of PDFs and the system converts them better and better until import is essentially perfect. This is achievable — but it is important to engineer it the right way. The foundation model (Claude) does not retrain itself on our uploads. Instead, the system learns through five compounding mechanisms that we own and control. Each one turns every uploaded PDF, and every human correction, into a permanent asset. This is better than model fine-tuning: it is inspectable, correctable, instant, and it compounds.
## 10. Mechanism 1 — Template Fingerprinting (the biggest win)
Business documents are overwhelmingly repetitive. Real estate especially: the same FloridaRealtors/FloridaBar contracts, the same addenda, the same disclosures, thousands of times. The Learning Engine exploits this:
- Every imported PDF gets a layout fingerprint: page count, text-position signature, structural hash of extracted layout, plus an embedding of the first pages.
- On import, the fingerprint is matched against the template library. A match means the document type has been seen and mapped before — the stored, human-verified field map and structure are applied instantly. Conversion is perfect by definition, in milliseconds, at near-zero AI cost.
- No match: full AI extraction runs, the result is verified/corrected by a human once, and that correction is saved as a new template. The next instance of that form is perfect forever.
- Fuzzy matching handles revisions (e.g., a form updated year-over-year): high-similarity partial matches pre-fill from the nearest template and flag only the changed regions for review.
This mechanism alone means the system converges toward perfection as a mathematical certainty for recurring document types — which is most of what a brokerage, contractor, or ministry actually signs. The template library becomes a proprietary, compounding asset: the more documents flow through XOsign, the wider the moat.
## 11. Mechanism 2 — Correction Capture (human-in-the-loop ground truth)
- Every time a user fixes anything the AI produced — moves a field, retypes an extracted value, relabels a block, rejects a promotion diff — the before/after pair is captured as a labeled example.
- Corrections write to a ground-truth store in Supabase keyed by docType and template fingerprint.
- The UI makes corrections effortless (drag the field, done) so labeling happens as a byproduct of normal work — nobody ever performs a separate training task.
## 12. Mechanism 3 — The Prompt & Few-Shot Bank
- Extraction prompts are versioned assets per docType, not hard-coded strings: prompts/real_estate.purchase_agreement/v14.
- The best corrected examples are automatically injected as few-shot examples into extraction prompts for that docType. Claude gets better at Florida purchase agreements because it is shown our verified gold examples of Florida purchase agreements.
- The Haiku-to-Sonnet-to-Opus cascade (already proven in the Christ-Content Gate) controls cost: cheap model first, escalate only on low confidence. Confidence thresholds are tuned from the eval corpus.
## 13. Mechanism 4 — The Evaluation Corpus & Regression Harness
- Every verified import joins the eval corpus: input PDF plus gold-standard XODOC output.
- Nightly (or per prompt/pipeline change), the harness re-runs imports across the corpus and scores them. No prompt change ships if any docType score regresses.
- Core metrics: field detection precision/recall; text extraction accuracy; table structure accuracy; visual fidelity score (pixel diff of re-render vs original, for promotion); entity extraction F1; per-document AI cost; template hit rate.
- A simple dashboard (Next.js + Supabase) shows the curves going up. This is also the marketing proof: measurable, improving accuracy.
## 14. Mechanism 5 — Active Learning Queue
- Every import produces per-element confidence scores. High-confidence results auto-accept; low-confidence items enter a review queue.
- Reviewers see only the uncertain 5%, not the whole document — maximum learning per minute of human attention.
- Queue priority favors high-frequency fingerprints: fixing one popular form once improves thousands of future imports.
## 15. Data Pipeline & Storage Layout
Supabase
├── storage/xodocs/            master .xodoc files
├── storage/corpus/            eval corpus (pdf + gold xodoc pairs)
├── table: templates           fingerprint, docType, field_map, version
├── table: corrections         before/after, element type, fingerprint ref
├── table: import_runs         scores, cost, model path, confidence
└── table: prompt_versions     per-docType prompt + few-shot manifest
## 16. Privacy & Data Governance (required before mass upload)
The uploaded corpus will contain real client PII: names, addresses, financials, signatures. Before the mass-upload learning campaign begins:
- Consent & terms: platform terms must state that documents may be processed by AI services to provide and improve the service; broker documents may carry their own confidentiality duties — review with counsel.
- Redaction path: an automated PII redaction pass (names, SSNs, account numbers) creates sanitized corpus copies for the eval harness and few-shot bank; raw documents stay in the production store only.
- API configuration: use the Claude API under standard commercial terms (API inputs are not used to train Anthropic models by default); document this in the privacy policy.
- Retention & deletion: corpus entries must be deletable per source document; template maps derived from a form (not from a client’s data) survive deletion cleanly by design.
- Access control: corpus and correction tables behind RLS; reviewer role scoped; audit access to raw documents.
## 17. The Flywheel, End to End
Upload PDF
-> fingerprint match?  YES -> perfect import instantly (template library)
NO  -> AI extraction (cascade) + confidence scores
-> low-confidence items -> review queue -> human fixes (seconds)
-> corrections saved -> new template + few-shot examples + eval corpus
-> nightly harness verifies nothing regressed, tunes thresholds
-> next similar PDF imports better, cheaper, or perfectly

Every document makes the system permanently better. Nothing is wasted.
## 18. Rollout Plan for the Learning Campaign

| Stage | Action | Outcome |
|---|---|---|
| Seed (wk 1-2) | Laurent uploads the core Florida forms library + Chosen forms suite; each verified once | Template library covers the highest-frequency documents day one |
| Calibrate (wk 3-4) | Run eval harness, tune confidence thresholds and cascade escalation points | Auto-accept rate and cost per import optimized |
| Broaden (wk 5+) | Mass upload of historical PDFs; active learning queue worked down | Coverage expands to the long tail |
| Compound (ongoing) | Every live XOsign envelope feeds the flywheel automatically | Accuracy curves rise with zero dedicated effort |

Definition of done for "perfect": 99%+ template hit rate on recurring document types, 95%+ field precision on first-seen documents, and every miss captured as a one-time correction that never repeats. That is a universal document engine — and the corpus, templates, and correction history behind it are an asset no competitor can copy by copying the format.
