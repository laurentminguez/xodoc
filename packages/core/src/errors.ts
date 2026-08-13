import type { ValidationIssue } from './validate.js';
import type { IntegrityReport } from './container.js';

export class XodocError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** The container is not a readable .xodoc (bad zip, missing/unparsable required members). */
export class XodocParseError extends XodocError {}

/** One or more JSON layers failed schema or cross-reference validation. */
export class XodocValidationError extends XodocError {
  constructor(public issues: ValidationIssue[]) {
    super(
      `XODOC validation failed with ${issues.length} issue(s):\n` +
        issues.map((i) => `  - [${i.file}] ${i.path}: ${i.message}`).join('\n'),
    );
  }
}

/** Member hashes do not match the manifest inventory. */
export class XodocIntegrityError extends XodocError {
  constructor(public report: IntegrityReport) {
    const parts: string[] = [];
    if (report.mismatched.length) parts.push(`hash mismatch: ${report.mismatched.join(', ')}`);
    if (report.missing.length) parts.push(`listed but absent: ${report.missing.join(', ')}`);
    super(`XODOC integrity check failed — ${parts.join('; ') || 'unknown failure'}`);
  }
}
