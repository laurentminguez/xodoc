import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { writeXodoc } from '../../core/src/index.js';
import { buildSampleDoc } from '../../core/test/fixtures.js';

// End-to-end against the BUILT artifact (npm test builds first), so this
// also proves the compiled packages wire together outside vitest aliases.
const cliPath = fileURLToPath(new URL('../dist/main.js', import.meta.url));

function run(args: string[], cwd: string): { stdout: string; code: number } {
  try {
    const stdout = execFileSync(process.execPath, [cliPath, ...args], { cwd, encoding: 'utf8' });
    return { stdout, code: 0 };
  } catch (err) {
    const e = err as { status?: number; stdout?: string };
    return { stdout: e.stdout ?? '', code: e.status ?? 1 };
  }
}

describe('xodoc CLI', () => {
  const dir = mkdtempSync(join(tmpdir(), 'xodoc-cli-'));
  const samplePath = join(dir, 'sample.xodoc');
  writeFileSync(samplePath, writeXodoc(buildSampleDoc()));

  it('new creates a valid starter document', () => {
    const created = run(['new', '-o', 'starter.xodoc', '--title', 'Hello XODOC'], dir);
    expect(created.code).toBe(0);
    expect(created.stdout).toMatch(/created starter\.xodoc \(xod_/);
    const validated = run(['validate', 'starter.xodoc'], dir);
    expect(validated.code).toBe(0);
    expect(validated.stdout).toContain('OK');
  });

  it('validate passes the sample and inspect summarizes it', () => {
    expect(run(['validate', 'sample.xodoc'], dir).code).toBe(0);
    const inspect = run(['inspect', 'sample.xodoc'], dir);
    expect(inspect.code).toBe(0);
    expect(inspect.stdout).toContain('Residential Purchase Agreement');
    expect(inspect.stdout).toContain('7 field(s)');
    expect(inspect.stdout).toContain('chain verifies');
  });

  it('export --format md emits the markdown projection', () => {
    const out = run(['export', 'sample.xodoc', '--format', 'md'], dir);
    expect(out.code).toBe(0);
    expect(out.stdout).toContain('# Purchase Agreement');
    expect(out.stdout).toContain('{{buyer_name}}');
  });

  it('export --format html emits the html projection', () => {
    const out = run(['export', 'sample.xodoc', '--format', 'html'], dir);
    expect(out.code).toBe(0);
    expect(out.stdout).toContain('<!doctype html>');
  });

  it('validate fails on a corrupted container', () => {
    const bytes = writeXodoc(buildSampleDoc());
    // Corrupt one byte in the middle of the archive.
    bytes[Math.floor(bytes.length / 2)] = bytes[Math.floor(bytes.length / 2)]! ^ 0xff;
    const badPath = join(dir, 'bad.xodoc');
    writeFileSync(badPath, bytes);
    expect(run(['validate', 'bad.xodoc'], dir).code).toBe(1);
  });
});
