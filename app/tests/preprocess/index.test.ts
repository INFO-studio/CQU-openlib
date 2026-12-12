import { describe, expect, it } from 'vite-plus/test';
import preprocess from '~/utils/preprocess';
import {
  ADMONITION_END,
  ADMONITION_START,
} from '~/utils/preprocess/placeholders';

describe('preprocess', () => {
  it('normalizes CRLF and fences admonition bodies without TAB markers', () => {
    const input = '!!! note "t"\r\n    body\r\nnext';
    expect(preprocess(input)).toBe(
      [
        ADMONITION_START,
        '!!! note "t"',
        '',
        'body',
        ADMONITION_END,
        'next',
      ].join('\n'),
    );
  });

  it('preserves nested list indentation outside admonitions', () => {
    const input = ['* a', '    * b', '        * c', ''].join('\n');
    expect(preprocess(input)).toBe(input);
  });

  it('preserves nested lists inside admonition bodies (after one un-indent)', () => {
    const input = ['!!! tip "t"', '    * a', '        * b', 'outside'].join(
      '\n',
    );
    expect(preprocess(input)).toBe(
      [
        ADMONITION_START,
        '!!! tip "t"',
        '',
        '* a',
        '    * b',
        ADMONITION_END,
        'outside',
      ].join('\n'),
    );
  });

  it('preserves HTML comments, tags, and custom syntax inside fenced code blocks', () => {
    const input = [
      '<!-- real comment removed -->',
      '```html',
      '<!-- kept comment -->',
      '<div>hello</div>',
      '<figure><img src="a.png" /></figure>',
      '<ImageGallery>',
      '```',
      '',
      '~~~markdown',
      '!!! note "demo"',
      '    === "Tab A"',
      '        ^^^ "Fold"',
      '~~~',
    ].join('\n');

    expect(preprocess(input)).toBe(
      [
        '',
        '```html',
        '<!-- kept comment -->',
        '<div>hello</div>',
        '<figure><img src="a.png" /></figure>',
        '<ImageGallery>',
        '```',
        '',
        '~~~markdown',
        '!!! note "demo"',
        '    === "Tab A"',
        '        ^^^ "Fold"',
        '~~~',
      ].join('\n'),
    );
  });

  it('supports longer outer fences wrapping inner backtick fences', () => {
    const input = [
      '````markdown',
      '```html',
      '<!-- still kept -->',
      '```',
      '````',
    ].join('\n');
    expect(preprocess(input)).toBe(input);
  });

  it('does not treat single-line inline backtick spans as fenced blocks', () => {
    const input = ['Use ```code``` here', '<!-- removed -->', 'after'].join(
      '\n',
    );
    expect(preprocess(input)).toBe(
      ['Use ```code``` here', '', 'after'].join('\n'),
    );
  });

  it('preserves fenced code blocks inside content tabs without mangling comments or indent', () => {
    const input = [
      '=== "Python"',
      '    ```python',
      '    # <!-- keep comment -->',
      '    if True:',
      '        print("ok")',
      '    ```',
    ].join('\n');

    const output = preprocess(input);
    expect(output).toContain(
      [
        '=== "Python"',
        '    ```python',
        '    # <!-- keep comment -->',
        '    if True:',
        '        print("ok")',
        '    ```',
      ].join('\n'),
    );
  });

  it('un-indents fenced code blocks inside admonitions while protecting their body', () => {
    const input = [
      '!!! note "example"',
      '    ```html',
      '    <!-- kept inside admonition -->',
      '      <div>indented</div>',
      '    ```',
      'outside',
    ].join('\n');

    expect(preprocess(input)).toBe(
      [
        ADMONITION_START,
        '!!! note "example"',
        '',
        '```html',
        '<!-- kept inside admonition -->',
        '  <div>indented</div>',
        '```',
        ADMONITION_END,
        'outside',
      ].join('\n'),
    );
  });

  it('keeps unclosed fenced code blocks intact until EOF', () => {
    const input = ['```html', '<!-- kept -->', '<div>open</div>'].join('\n');
    expect(preprocess(input)).toBe(input);
  });
});
