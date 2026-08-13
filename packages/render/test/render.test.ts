import { describe, expect, it } from 'vitest';
import { toHtml, toMarkdown } from '../src/index.js';
import { buildSampleDoc } from '../../core/test/fixtures.js';

describe('toMarkdown', () => {
  it('projects the block tree with frontmatter and placeholders', () => {
    const md = toMarkdown(buildSampleDoc());
    expect(md).toContain('# Purchase Agreement');
    expect(md).toContain('{{buyer_name}}');
    expect(md).toContain('docType: "real_estate.purchase_agreement"');
    expect(md).toContain('| **Item** | **Amount** |');
    expect(md).toContain('- [x] Inspection contingency');
    expect(md).toContain('- [ ] Appraisal contingency');
    expect(md).toContain('**1 Financing.**');
    expect(md).toContain('## Signatures');
  });

  it('renders filled values in place of placeholders', () => {
    const doc = buildSampleDoc();
    doc.fields!.fields.find((f) => f.id === 'buyer_name')!.value = 'Jane Q. Buyer';
    const md = toMarkdown(doc);
    expect(md).toContain('between Jane Q. Buyer (Buyer)');
    expect(md).not.toContain('{{buyer_name}}');
  });

  it('omits frontmatter on request', () => {
    const md = toMarkdown(buildSampleDoc(), { frontmatter: false });
    expect(md.startsWith('# Purchase Agreement')).toBe(true);
  });

  it('escapes markdown-significant characters in text runs', () => {
    const doc = buildSampleDoc();
    doc.content.blocks.push({ id: 'bz', type: 'paragraph', runs: [{ text: 'price is *not* [final]' }] });
    const md = toMarkdown(doc, { frontmatter: false });
    expect(md).toContain('price is \\*not\\* \\[final\\]');
  });
});

describe('toHtml', () => {
  it('produces a self-contained themed document', () => {
    const html = toHtml(buildSampleDoc());
    expect(html).toContain('<!doctype html>');
    expect(html).toContain('--color-primary: #1F3557');
    expect(html).toContain('--font-body: Inter');
    expect(html).toContain('<h1 id="b1">Purchase Agreement</h1>');
    expect(html).toContain('data-field="buyer_name"');
    expect(html).toContain('<th><strong>Item</strong></th>');
    expect(html).toContain('type="checkbox" disabled checked');
    expect(html).toContain('name="xodoc-id" content="xod_');
  });

  it('escapes untrusted text', () => {
    const doc = buildSampleDoc();
    doc.content.blocks.push({
      id: 'bz',
      type: 'paragraph',
      runs: [{ text: '<script>alert(1)</script>' }],
    });
    const html = toHtml(doc);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('embeds container images as data URIs', () => {
    const doc = buildSampleDoc();
    doc.attachments.set('assets/logo.png', new Uint8Array([137, 80, 78, 71]));
    doc.render!.theme!.brand = { logo: 'assets/logo.png', letterhead: true };
    const html = toHtml(doc);
    expect(html).toContain('data:image/png;base64,iVBORw==');
  });
});
