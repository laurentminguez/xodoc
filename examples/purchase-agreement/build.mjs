#!/usr/bin/env node
/**
 * End-to-end demo: author the spec's own example document (a residential
 * purchase agreement) as a native XODOC, write the container, read it back
 * with full verification, and export the Markdown + HTML projections.
 *
 * Run from the repo root:  npm run example
 * Outputs land in examples/purchase-agreement/out/.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  appendAuditEvent,
  createXodoc,
  readXodoc,
  touch,
  verifyAuditChain,
  writeXodoc,
} from '../../packages/core/dist/index.js';
import { toHtml, toMarkdown } from '../../packages/render/dist/index.js';

const outDir = join(dirname(fileURLToPath(import.meta.url)), 'out');
mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------- authoring

const doc = createXodoc({
  title: 'Residential Purchase Agreement',
  class: 'native',
  language: 'en-US',
  actor: 'laurent@example.com',
  blocks: [
    { id: 'b1', type: 'heading', level: 1, runs: [{ text: 'Residential Purchase Agreement' }] },
    {
      id: 'b2',
      type: 'paragraph',
      runs: [
        { text: 'This agreement is made between ' },
        { type: 'fieldAnchor', field: 'buyer_name' },
        { text: ' (“Buyer”) and ' },
        { type: 'fieldAnchor', field: 'seller_name' },
        { text: ' (“Seller”), effective as of ' },
        { type: 'fieldAnchor', field: 'effective_date' },
        { text: '.' },
      ],
    },
    {
      id: 'sec-property',
      type: 'section',
      title: 'Property',
      children: [
        {
          id: 'c1',
          type: 'clause',
          number: '1.1',
          title: 'Description',
          runs: [
            { text: 'Seller agrees to sell and Buyer agrees to buy the real property located at ' },
            { type: 'fieldAnchor', field: 'property_address' },
            { text: ', together with all improvements and fixtures.' },
          ],
        },
      ],
    },
    {
      id: 'sec-price',
      type: 'section',
      title: 'Purchase Price & Financing',
      children: [
        {
          id: 'c2',
          type: 'clause',
          number: '2.1',
          title: 'Price',
          runs: [{ text: 'The total purchase price is as follows:' }],
        },
        {
          id: 't1',
          type: 'table',
          headerRows: 1,
          rows: [
            { cells: [{ runs: [{ text: 'Item', bold: true }] }, { runs: [{ text: 'Amount', bold: true }] }] },
            { cells: [{ runs: [{ text: 'Purchase price' }] }, { runs: [{ type: 'fieldAnchor', field: 'purchase_price' }] }] },
            { cells: [{ runs: [{ text: 'Initial deposit (escrow)' }] }, { runs: [{ type: 'fieldAnchor', field: 'deposit' }] }] },
            { cells: [{ runs: [{ text: 'Balance to close' }] }, { runs: [{ type: 'fieldAnchor', field: 'balance' }] }] },
          ],
        },
        {
          id: 'c3',
          type: 'clause',
          number: '2.2',
          title: 'Financing',
          runs: [
            { text: 'Buyer will pay by: ' },
            { type: 'fieldAnchor', field: 'financing' },
            { text: '. If financing is selected, the loan amount is ' },
            { type: 'fieldAnchor', field: 'loan_amount' },
            { text: '.' },
          ],
        },
      ],
    },
    {
      id: 'sec-contingencies',
      type: 'section',
      title: 'Contingencies',
      children: [
        {
          id: 'l1',
          type: 'list',
          style: 'check',
          items: [
            { runs: [{ text: 'Inspection contingency (15 days)' }], checked: true },
            { runs: [{ text: 'Appraisal at or above purchase price' }], checked: true },
            { runs: [{ text: 'Sale of Buyer’s current residence' }], checked: false },
          ],
        },
      ],
    },
    { id: 'd1', type: 'divider' },
    {
      id: 'sec-signatures',
      type: 'section',
      title: 'Signatures',
      children: [
        {
          id: 'p-sig',
          type: 'paragraph',
          runs: [{ text: 'Executed by the parties as of the effective date.', italic: true }],
        },
        { id: 'fa-buyer-sig', type: 'fieldAnchor', field: 'buyer_sig' },
        { id: 'fa-buyer-date', type: 'fieldAnchor', field: 'buyer_signed_on' },
        { id: 'fa-seller-sig', type: 'fieldAnchor', field: 'seller_sig' },
        { id: 'fa-seller-date', type: 'fieldAnchor', field: 'seller_signed_on' },
      ],
    },
  ],
  fields: [
    { id: 'buyer_name', type: 'text', label: 'Buyer Full Name', required: true, role: 'buyer', validation: { minLength: 2, maxLength: 120 } },
    { id: 'seller_name', type: 'text', label: 'Seller Full Name', required: true, role: 'seller' },
    { id: 'effective_date', type: 'date', label: 'Effective Date', required: true, role: 'buyer' },
    { id: 'property_address', type: 'text', label: 'Property Address', required: true, role: 'buyer' },
    { id: 'purchase_price', type: 'currency', label: 'Purchase Price', required: true, role: 'buyer', currency: 'USD' },
    { id: 'deposit', type: 'currency', label: 'Initial Deposit', role: 'buyer', currency: 'USD' },
    { id: 'balance', type: 'computed', label: 'Balance to Close', formula: 'purchase_price - deposit' },
    { id: 'financing', type: 'radioGroup', label: 'Financing', required: true, role: 'buyer', options: ['Cash', 'Conventional', 'FHA', 'VA'] },
    { id: 'loan_amount', type: 'currency', label: 'Loan Amount', role: 'buyer', currency: 'USD', visibleWhen: { field: 'financing', notEquals: 'Cash' } },
    { id: 'buyer_sig', type: 'signature', label: 'Buyer Signature', required: true, role: 'buyer' },
    { id: 'buyer_signed_on', type: 'dateSigned', label: 'Date', role: 'buyer' },
    { id: 'seller_sig', type: 'signature', label: 'Seller Signature', required: true, role: 'seller' },
    { id: 'seller_signed_on', type: 'dateSigned', label: 'Date', role: 'seller' },
  ],
  roles: [
    { id: 'buyer', label: 'Buyer', order: 1, permissions: ['fill', 'sign'] },
    { id: 'seller', label: 'Seller', order: 2, permissions: ['fill', 'sign'] },
  ],
  rules: [
    { when: { field: 'financing', equals: 'Cash' }, then: { hide: ['loan_amount'] } },
    { when: { field: 'financing', notEquals: 'Cash' }, then: { show: ['loan_amount'], require: ['loan_amount'] } },
  ],
  render: {
    theme: {
      fonts: { body: 'Inter', heading: 'Inter', mono: 'JetBrains Mono' },
      colors: { primary: '#1F3557', accent: '#2E5C9E' },
      page: { size: 'LETTER', margins: [72, 72, 72, 72] },
    },
  },
  ai: {
    summary: {
      short: 'Residential purchase agreement: buyer purchases real property from seller, price and financing to be filled.',
      generatedBy: 'example (hand-written sample metadata)',
    },
    classification: { docType: 'real_estate.purchase_agreement', jurisdiction: 'US-FL', confidence: 0.97 },
    entities: [
      { type: 'party', role: 'buyer', value: '{{buyer_name}}', blockRef: 'b2' },
      { type: 'party', role: 'seller', value: '{{seller_name}}', blockRef: 'b2' },
      { type: 'property', value: '{{property_address}}', blockRef: 'c1' },
    ],
    promptHints: {
      fillGuidance: 'Party name fields require legal names as they appear on government ID. The balance field is computed; never fill it directly.',
      riskFlags: [],
    },
  },
});

// Simulate the document going out for signature, then write the container.
appendAuditEvent(doc, { event: 'sent', to: ['buyer@example.com', 'seller@example.com'], channel: 'email' });
touch(doc);

const xodocPath = join(outDir, 'purchase-agreement.xodoc');
writeFileSync(xodocPath, writeXodoc(doc));

// ------------------------------------------------------------ verification

const bytes = new Uint8Array(readFileSync(xodocPath));
const { doc: reread, integrity, validation } = readXodoc(bytes);
const chain = verifyAuditChain(reread);

console.log(`wrote     ${xodocPath} (${bytes.length.toLocaleString()} bytes)`);
console.log(`id        ${reread.manifest.id}`);
console.log(`integrity ${integrity.ok ? 'ok' : 'FAILED'} — ${reread.manifest.files.length} members hashed`);
console.log(`schema    ${validation.valid ? 'valid' : 'INVALID'}`);
console.log(`audit     ${reread.audit.chain.length} events, chain ${chain.ok ? 'verifies' : 'BROKEN'}`);

// ------------------------------------------------------------- projections

const mdPath = join(outDir, 'purchase-agreement.md');
writeFileSync(mdPath, toMarkdown(reread));
console.log(`exported  ${mdPath}`);

const htmlPath = join(outDir, 'purchase-agreement.html');
writeFileSync(htmlPath, toHtml(reread));
console.log(`exported  ${htmlPath}`);
