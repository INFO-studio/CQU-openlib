import { describe, expect, it } from 'vite-plus/test';
import {
  baseDirFromDocUrl,
  normalizeDocHref,
  resolveDocHref,
} from '~/utils/normalizeDocHref';

describe('normalizeDocHref', () => {
  it('strips .md / .mdx and keeps hash/query', () => {
    expect(normalizeDocHref('foo.md')).toBe('foo');
    expect(normalizeDocHref('./bar.mdx#x')).toBe('./bar#x');
    expect(normalizeDocHref('/course/foo.md?q=1')).toBe('/course/foo?q=1');
  });

  it('maps index links to the parent folder', () => {
    expect(normalizeDocHref('index.md')).toBe('./');
    expect(normalizeDocHref('./index.md')).toBe('./');
    expect(normalizeDocHref('/index.md')).toBe('/');
    expect(normalizeDocHref('/course/index.md')).toBe('/course/');
    expect(normalizeDocHref('../index.md')).toBe('../');
  });

  it('leaves external and special schemes alone', () => {
    expect(normalizeDocHref('https://a.com/x.md')).toBe('https://a.com/x.md');
    expect(normalizeDocHref('mailto:a@b.com')).toBe('mailto:a@b.com');
    expect(normalizeDocHref('tel:123')).toBe('tel:123');
    expect(normalizeDocHref('//cdn.example/x.md')).toBe('//cdn.example/x.md');
    expect(normalizeDocHref('#anchor')).toBe('#anchor');
  });

  it('keeps absolute /doc/* markdown URLs intact for raw fetch', () => {
    expect(normalizeDocHref('/doc/sundry/说明书/index.md')).toBe(
      '/doc/sundry/说明书/index.md',
    );
    expect(normalizeDocHref('/doc/course/高等数学.md?x=1')).toBe(
      '/doc/course/高等数学.md?x=1',
    );
  });

  it('handles empty input', () => {
    expect(normalizeDocHref('')).toBe('');
  });
});

describe('baseDirFromDocUrl', () => {
  it('uses the folder itself for index.md sources', () => {
    expect(baseDirFromDocUrl('/doc/index.md')).toBe('/');
    expect(baseDirFromDocUrl('/doc/academic/index.md')).toBe('/academic');
    expect(baseDirFromDocUrl('/doc/academic/入学必看/index.md')).toBe(
      '/academic/入学必看',
    );
  });

  it('uses the parent folder for leaf .md sources', () => {
    expect(baseDirFromDocUrl('/doc/club.md')).toBe('/');
    expect(
      baseDirFromDocUrl(
        '/doc/academic/专业培养方案/大数据与软件学院/软件工程.md',
      ),
    ).toBe('/academic/专业培养方案/大数据与软件学院');
  });
});

describe('resolveDocHref', () => {
  it('resolves relative index links against the current doc directory', () => {
    expect(resolveDocHref('入学必看/index.md', '/academic')).toBe(
      '/academic/入学必看',
    );
    expect(resolveDocHref('academic/入学必看/index.md', '/')).toBe(
      '/academic/入学必看',
    );
    expect(resolveDocHref('../contributor/茵符草.md', '/academic')).toBe(
      '/contributor/茵符草',
    );
  });

  it('resolves MkDocs-style climbs from leaf curriculum pages into /course', () => {
    const base = '/academic/专业培养方案/大数据与软件学院';
    expect(resolveDocHref('../../../course/软件生产实习.md', base)).toBe(
      '/course/软件生产实习',
    );
  });

  it('keeps absolute and external hrefs', () => {
    expect(resolveDocHref('/course/foo.md', '/academic')).toBe('/course/foo');
    expect(resolveDocHref('/doc/sundry/说明书/index.md', '/academic')).toBe(
      '/doc/sundry/说明书/index.md',
    );
    expect(resolveDocHref('https://a.com/x.md', '/academic')).toBe(
      'https://a.com/x.md',
    );
  });

  it('preserves query strings and hash fragments on relative and absolute links', () => {
    expect(resolveDocHref('./guide.md#安装', '/skill')).toBe(
      '/skill/guide#安装',
    );
    expect(resolveDocHref('../map?campus=a#top', '/academic')).toBe(
      '/map?campus=a#top',
    );
    expect(resolveDocHref('/foo/#sec', '/academic')).toBe('/foo#sec');
    expect(resolveDocHref('/map/?campus=b', '/academic')).toBe('/map?campus=b');
  });
});
