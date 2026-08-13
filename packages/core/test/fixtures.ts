import { createXodoc } from '../src/index.js';
import type { XodocDocument } from '../src/index.js';

/**
 * A compact version of the spec's own example (§3.2 / §4.2): a purchase
 * agreement with inline field anchors, roles, a conditional field, a rule,
 * a table, and a checklist. Shared by core and render tests.
 */
export function buildSampleDoc(): XodocDocument {
  const doc = createXodoc({
    title: 'Residential Purchase Agreement',
    class: 'native',
    language: 'en-US',
    actor: 'laurent@example.com',
    created: '2026-08-12T14:00:00.000Z',
    blocks: [
      { id: 'b1', type: 'heading', level: 1, runs: [{ text: 'Purchase Agreement' }] },
      {
        id: 'b2',
        type: 'paragraph',
        runs: [
          { text: 'This agreement is made between ' },
          { type: 'fieldAnchor', field: 'buyer_name' },
          { text: ' (Buyer) and ' },
          { type: 'fieldAnchor', field: 'seller_name' },
          { text: ' (Seller).' },
        ],
      },
      {
        id: 'b3',
        type: 'clause',
        number: '1',
        title: 'Financing',
        runs: [{ text: 'Buyer will pay the purchase price as selected: ' }, { type: 'fieldAnchor', field: 'financing' }],
      },
      {
        id: 'b4',
        type: 'table',
        headerRows: 1,
        rows: [
          { cells: [{ runs: [{ text: 'Item', bold: true }] }, { runs: [{ text: 'Amount', bold: true }] }] },
          { cells: [{ runs: [{ text: 'Purchase price' }] }, { runs: [{ type: 'fieldAnchor', field: 'purchase_price' }] }] },
          { cells: [{ runs: [{ text: 'Loan amount' }] }, { runs: [{ type: 'fieldAnchor', field: 'loan_amount' }] }] },
        ],
      },
      {
        id: 'b5',
        type: 'list',
        style: 'check',
        items: [
          { runs: [{ text: 'Inspection contingency' }], checked: true },
          { runs: [{ text: 'Appraisal contingency' }], checked: false },
        ],
      },
      {
        id: 'b6',
        type: 'section',
        title: 'Signatures',
        children: [
          { id: 'b6a', type: 'fieldAnchor', field: 'buyer_sig' },
          { id: 'b6b', type: 'fieldAnchor', field: 'seller_sig' },
        ],
      },
    ],
    fields: [
      {
        id: 'buyer_name',
        type: 'text',
        label: 'Buyer Full Name',
        required: true,
        role: 'buyer',
        validation: { minLength: 2, maxLength: 120 },
      },
      { id: 'seller_name', type: 'text', label: 'Seller Full Name', required: true, role: 'seller' },
      {
        id: 'financing',
        type: 'radioGroup',
        label: 'Financing',
        role: 'buyer',
        options: ['Cash', 'Conventional', 'FHA', 'VA'],
      },
      {
        id: 'purchase_price',
        type: 'currency',
        label: 'Purchase Price',
        role: 'buyer',
        currency: 'USD',
      },
      {
        id: 'loan_amount',
        type: 'currency',
        label: 'Loan Amount',
        role: 'buyer',
        currency: 'USD',
        visibleWhen: { field: 'financing', notEquals: 'Cash' },
      },
      { id: 'buyer_sig', type: 'signature', label: 'Buyer Signature', role: 'buyer' },
      { id: 'seller_sig', type: 'signature', label: 'Seller Signature', role: 'seller' },
    ],
    roles: [
      { id: 'buyer', label: 'Buyer', order: 1 },
      { id: 'seller', label: 'Seller', order: 2 },
    ],
    rules: [{ when: { field: 'financing', equals: 'FHA' }, then: { show: ['loan_amount'] } }],
    render: {
      theme: {
        fonts: { body: 'Inter', heading: 'Inter', mono: 'JetBrains Mono' },
        colors: { primary: '#1F3557', accent: '#2E5C9E' },
        page: { size: 'LETTER', margins: [72, 72, 72, 72] },
      },
    },
    ai: {
      summary: { short: 'Purchase agreement between a buyer and a seller.' },
      classification: { docType: 'real_estate.purchase_agreement', jurisdiction: 'US-FL', confidence: 0.97 },
      entities: [{ type: 'party', role: 'buyer', value: '{{buyer_name}}', blockRef: 'b2' }],
      promptHints: { fillGuidance: 'Buyer fields require legal names as on ID.' },
    },
  });
  return doc;
}
