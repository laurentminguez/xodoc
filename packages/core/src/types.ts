/**
 * TypeScript types for the XODOC v1 container.
 *
 * Every interface carries an index signature: XODOC readers and writers
 * MUST preserve unknown properties (forward compatibility is a design rule
 * of the format, not an implementation choice).
 */

// ---------------------------------------------------------------- manifest

export interface ManifestFileEntry {
  /** Container-relative path, forward slashes, no leading slash. */
  path: string;
  /** Lowercase hex SHA-256 of the member's bytes. */
  sha256: string;
  media?: string;
  [key: string]: unknown;
}

export type DocumentClass = 'native' | 'wrapped';

export interface Manifest {
  /** Format version, e.g. "1.0". */
  xodoc: string;
  /** Globally unique document id: "xod_" + ULID. */
  id: string;
  class: DocumentClass;
  title?: string;
  created: string;
  modified?: string;
  generator?: string;
  language?: string;
  /** Inventory of every member file except the manifest itself. */
  files: ManifestFileEntry[];
  fidelity?: { original?: string; pageCount?: number; [key: string]: unknown };
  /** Carrier integrity rule (spec §9.3): hash of the visible render generated alongside this container. */
  renderHash?: string;
  extensions?: string[];
  [key: string]: unknown;
}

// ----------------------------------------------------------------- content

export interface TextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  code?: boolean;
  color?: string;
  href?: string;
  [key: string]: unknown;
}

export interface FieldAnchorRun {
  type: 'fieldAnchor';
  /** id of a field defined in fields.json. */
  field: string;
  [key: string]: unknown;
}

export type Run = TextRun | FieldAnchorRun;

export function isFieldAnchorRun(run: Run): run is FieldAnchorRun {
  return (run as FieldAnchorRun).type === 'fieldAnchor';
}

export interface ListItem {
  runs?: Run[];
  /** Checklist variant only. */
  checked?: boolean;
  children?: Block[];
  [key: string]: unknown;
}

export interface TableCell {
  runs?: Run[];
  blocks?: Block[];
  colspan?: number;
  rowspan?: number;
  align?: 'left' | 'center' | 'right';
  [key: string]: unknown;
}

export interface TableRow {
  cells: TableCell[];
  [key: string]: unknown;
}

export type BlockType =
  | 'heading'
  | 'paragraph'
  | 'list'
  | 'table'
  | 'image'
  | 'divider'
  | 'pagebreak'
  | 'section'
  | 'clause'
  | 'fieldAnchor'
  | 'embed';

export interface Block {
  /** Stable id, unique within the document. */
  id: string;
  type: BlockType | (string & {});
  runs?: Run[];
  children?: Block[];
  // heading
  level?: number;
  // list
  style?: 'bullet' | 'number' | 'check';
  items?: ListItem[];
  // table
  rows?: TableRow[];
  headerRows?: number;
  columnWidths?: number[];
  // image / embed
  src?: string;
  alt?: string;
  width?: number;
  height?: number;
  href?: string;
  // section / clause
  title?: string;
  number?: string;
  refs?: string[];
  numbering?: { scope?: string; start?: number; [key: string]: unknown };
  repeatable?: boolean;
  // fieldAnchor
  field?: string;
  [key: string]: unknown;
}

export interface ContentDoc {
  blocks: Block[];
  [key: string]: unknown;
}

// ------------------------------------------------------------------ fields

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'currency'
  | 'date'
  | 'time'
  | 'email'
  | 'phone'
  | 'checkbox'
  | 'radioGroup'
  | 'dropdown'
  | 'multiSelect'
  | 'signature'
  | 'initials'
  | 'dateSigned'
  | 'attachment'
  | 'computed';

export interface FieldOption {
  value: string;
  label?: string;
  [key: string]: unknown;
}

export interface FieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  message?: string;
  [key: string]: unknown;
}

export interface Condition {
  field: string;
  equals?: unknown;
  notEquals?: unknown;
  in?: unknown[];
  notIn?: unknown[];
  greaterThan?: number;
  lessThan?: number;
  isEmpty?: boolean;
  isChecked?: boolean;
  [key: string]: unknown;
}

export interface FieldPlacement {
  mode: 'inline' | 'overlay';
  /** 1-based page number (overlay mode). */
  page?: number;
  /** PDF points (72/inch), origin top-left, y increases downward. */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  [key: string]: unknown;
}

export interface Field {
  id: string;
  type: FieldType | (string & {});
  label?: string;
  description?: string;
  required?: boolean;
  /** id of a role in roles[]. Fields bind to abstract roles, never people. */
  role?: string;
  options?: Array<string | FieldOption>;
  validation?: FieldValidation;
  visibleWhen?: Condition;
  requiredWhen?: Condition;
  placement?: FieldPlacement;
  /** For computed fields: expression over other field ids. */
  formula?: string;
  currency?: string;
  default?: unknown;
  /** Filled value; absent on templates. */
  value?: unknown;
  valueHash?: string;
  [key: string]: unknown;
}

export interface Role {
  id: string;
  label?: string;
  /** Signing order; equal values sign in parallel. */
  order?: number;
  permissions?: Array<'view' | 'fill' | 'sign' | 'approve'>;
  [key: string]: unknown;
}

export interface Rule {
  when: Condition;
  then: {
    show?: string[];
    hide?: string[];
    require?: string[];
    setValue?: Record<string, unknown>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface FieldsDoc {
  fields: Field[];
  roles?: Role[];
  rules?: Rule[];
  [key: string]: unknown;
}

// ------------------------------------------------------------------ render

export interface Theme {
  fonts?: { body?: string; heading?: string; mono?: string; [key: string]: unknown };
  colors?: Record<string, string>;
  page?: {
    size?: 'LETTER' | 'LEGAL' | 'A4' | 'A5' | { width: number; height: number };
    /** [top, right, bottom, left] in PDF points. */
    margins?: number[];
    [key: string]: unknown;
  };
  spacing?: { paragraph?: number; lineHeight?: number; [key: string]: unknown };
  brand?: { logo?: string; letterhead?: boolean; [key: string]: unknown };
  [key: string]: unknown;
}

export interface RenderOverride {
  blockRef: string;
  align?: 'left' | 'center' | 'right' | 'justify';
  keepWithNext?: boolean;
  pageBreakBefore?: boolean;
  [key: string]: unknown;
}

export interface RenderDoc {
  theme?: Theme;
  overrides?: RenderOverride[];
  [key: string]: unknown;
}

// -------------------------------------------------------------------- ai

export interface AiEntity {
  type: string;
  value: string;
  role?: string;
  blockRef?: string;
  confidence?: number;
  [key: string]: unknown;
}

export interface AiDoc {
  summary?: { short?: string; long?: string; generatedBy?: string; at?: string; [key: string]: unknown };
  classification?: { docType?: string; jurisdiction?: string; confidence?: number; [key: string]: unknown };
  entities?: AiEntity[];
  promptHints?: { fillGuidance?: string; riskFlags?: string[]; [key: string]: unknown };
  embeddings?: {
    model?: string;
    ref?: string;
    granularity?: 'document' | 'section' | 'block';
    dimensions?: number;
    [key: string]: unknown;
  };
  conversationLog?: Array<{ at?: string; actor?: string; action?: string; note?: string; [key: string]: unknown }>;
  [key: string]: unknown;
}

// ------------------------------------------------------------------- audit

export interface AuditEvent {
  /** 1-based, strictly increasing by 1. */
  seq: number;
  event: string;
  at: string;
  actor?: string;
  role?: string;
  field?: string;
  to?: string | string[];
  channel?: string;
  method?: string;
  ip?: string;
  userAgent?: string;
  reason?: string;
  valueHash?: string;
  /** SHA-256 of the canonical document state (content + fields) at event time. */
  docHash: string;
  /** SHA-256 of the previous chain entry's canonical JSON. Required after the first event. */
  prevHash?: string;
  [key: string]: unknown;
}

export interface AuditDoc {
  chain: AuditEvent[];
  certificates?: Array<{ type?: string; ref?: string; issuer?: string; [key: string]: unknown }>;
  [key: string]: unknown;
}

// ---------------------------------------------------------------- document

/**
 * An in-memory XODOC document: the five JSON layers plus every binary
 * member of the container (assets/, fidelity/, exports/) keyed by
 * container-relative path.
 */
export interface XodocDocument {
  manifest: Manifest;
  content: ContentDoc;
  fields?: FieldsDoc;
  render?: RenderDoc;
  ai?: AiDoc;
  audit?: AuditDoc;
  attachments: Map<string, Uint8Array>;
}
