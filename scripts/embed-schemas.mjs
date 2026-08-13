#!/usr/bin/env node
// Embeds schemas/1.0/*.schema.json into packages/core/src/schemas.gen.ts.
// The JSON files at the repo root are the canonical, published standard;
// the generated module is a byte-faithful copy so @xodoc/core validates
// without runtime filesystem access (browser-safe by construction).
// Run via `npm run gen:schemas`. The generated file is committed; a test
// asserts it is in sync with the canonical schemas.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const schemaDir = join(root, 'schemas', '1.0');
const outFile = join(root, 'packages', 'core', 'src', 'schemas.gen.ts');

const entries = readdirSync(schemaDir)
  .filter((f) => f.endsWith('.schema.json'))
  .sort();

let out = `// GENERATED FILE — do not edit by hand.
// Source of truth: schemas/1.0/*.schema.json (regenerate with \`npm run gen:schemas\`).

`;
const names = [];
for (const file of entries) {
  const name = file.replace('.schema.json', '');
  names.push(name);
  const json = JSON.parse(readFileSync(join(schemaDir, file), 'utf8'));
  out += `export const ${name}Schema = ${JSON.stringify(json, null, 2)} as const;\n\n`;
}
out += `export const allSchemas = {\n${names.map((n) => `  ${n}: ${n}Schema,`).join('\n')}\n} as const;\n`;

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, out);
console.log(`embedded ${entries.length} schemas -> ${outFile}`);
