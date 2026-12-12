import { describe, expect, it } from 'vite-plus/test';
import preprocess from '~/utils/preprocess';

describe('preprocessHtmlBlocks', () => {
  it('extracts markdown images from single-line figures', () => {
    const input =
      '<figure markdown="span"><div>![preview](/doc/a.svg){.cqu-logo}</div><figcaption>预览</figcaption></figure>';
    expect(preprocess(input)).toBe(
      [
        '![preview](/doc/a.svg){.cqu-logo}',
        '',
        '<p class="docs-figcaption">预览</p>',
        '',
      ].join('\n'),
    );
  });

  it('keeps cqu-logo-container wrapper for visual-identity previews', () => {
    const input =
      '<figure markdown="span"><div class="cqu-logo-container">![preview](/doc/a.svg){.cqu-logo}</div><figcaption>预览</figcaption></figure>';
    expect(preprocess(input)).toBe(
      [
        '<div class="cqu-logo-container"><img class="cqu-logo" src="/doc/a.svg" alt="preview" /></div>',
        '',
        '<p class="docs-figcaption">预览</p>',
        '',
      ].join('\n'),
    );
  });

  it('extracts images from multi-line MkDocs figures (魔法领域)', () => {
    const input = [
      '<figure markdown="span">',
      '![img001](/assets/doc/42_index_001.jpg)',
      '<figcaption>@ 键摄 pixiv: 90724581</figcaption>',
      '</figure>',
    ].join('\n');
    expect(preprocess(input)).toBe(
      [
        '![img001](/assets/doc/42_index_001.jpg)',
        '',
        '<p class="docs-figcaption">@ 键摄 pixiv: 90724581</p>',
        '',
      ].join('\n'),
    );
  });

  it('converts single-line center img tags to markdown', () => {
    const input = '<center><img src="/assets/doc/a.png" alt="pic1"></center>';
    expect(preprocess(input)).toBe('![pic1](/assets/doc/a.png)\n');
  });

  it('preserves leading indent of single-line HTML inside admonitions', () => {
    const input = [
      '!!! info "提示"',
      '    <center>居中文字</center>',
      '    后续正文',
    ].join('\n');
    const output = preprocess(input);
    expect(output).toContain('<center>居中文字</center>\n\n后续正文');
    // The admonition end marker must come AFTER 后续正文, not before <center>.
    expect(output.indexOf('后续正文')).toBeLessThan(
      output.indexOf('<!-- ADMONITION_END -->'),
    );
  });

  it('does not swallow trailing content when <figure> is unclosed', () => {
    const input = [
      '<figure markdown="span">',
      '正文一段',
      '![pic](/assets/a.png)',
      '正文二段',
    ].join('\n');
    expect(preprocess(input)).toBe(input);
  });
});
