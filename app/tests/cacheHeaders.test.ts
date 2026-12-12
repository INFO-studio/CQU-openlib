import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vite-plus/test';

const headers = readFileSync('public/_headers', 'utf8');

const ruleFor = (path: string): string => {
  const blocks = headers.split(/\n(?=\/)/);
  return blocks.find((block) => block.startsWith(`${path}\n`)) ?? '';
};

describe('Pagefind cache policy', () => {
  it('revalidates fixed runtime entrypoints after one day', () => {
    [
      '/search/pagefind/pagefind-entry.json',
      '/search/pagefind/pagefind.js',
      '/search/pagefind/pagefind-worker.js',
      '/search/pagefind/wasm.unknown.pagefind',
    ].forEach((path) => {
      expect(ruleFor(path)).toContain(
        'Cache-Control: public, max-age=86400, must-revalidate',
      );
    });
  });

  it('keeps content-addressed index assets immutable', () => {
    expect(ruleFor('/search/pagefind/fragment/*')).toContain(
      'max-age=31536000, immutable',
    );
    expect(ruleFor('/search/pagefind/index/*')).toContain(
      'max-age=31536000, immutable',
    );
  });

  it('marks raw markdown mirrors as noindex and caches crawl entrypoints', () => {
    ['/doc/*', '/*.md', '/*/*.md'].forEach((path) => {
      const rule = ruleFor(path);
      expect(rule).toContain('Content-Type: text/markdown; charset=utf-8');
      expect(rule).toContain('X-Robots-Tag: noindex, follow');
      expect(rule).toContain(
        'Cache-Control: public, max-age=60, stale-while-revalidate=600',
      );
    });
    expect(ruleFor('/robots.txt')).toContain(
      'Cache-Control: public, max-age=3600',
    );
    expect(ruleFor('/sitemap.xml')).toContain(
      'Cache-Control: public, max-age=3600',
    );
  });

  it('sets baseline security headers and HTML revalidation globally', () => {
    const globalRule = ruleFor('/*');
    expect(globalRule).toContain('X-Content-Type-Options: nosniff');
    expect(globalRule).toContain(
      'Referrer-Policy: strict-origin-when-cross-origin',
    );
    expect(globalRule).toContain('X-Frame-Options: DENY');
    expect(globalRule).toContain(
      'Permissions-Policy: camera=(), microphone=(), geolocation=(self)',
    );
    expect(globalRule).toContain(
      "Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    );
    expect(globalRule).toContain(
      'Cache-Control: public, max-age=0, must-revalidate',
    );
  });
});
