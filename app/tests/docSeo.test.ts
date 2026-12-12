import { describe, expect, it } from 'vite-plus/test';
import { extractDescriptionFromAst } from '~/lib/docDescription';
import { canonicalUrl, isNoindexPath } from '~/lib/pageMeta';
import type { MnRoot } from '~/types/mdast';
import { createDocProcessor } from '~/utils/docProcessor';
import preprocess from '~/utils/preprocess';
import {
  buildJsonLd,
  extractMarkdownSummary,
  renderRouteHtml,
} from '../../vite/docSeo';

const template = `<!doctype html>
<html>
  <head>
    <meta name="description" content="default" />
    <title>CQU-openlib</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

describe('document SEO shell', () => {
  it('renders route-specific title, description, canonical, social metadata and JSON-LD', () => {
    const html = renderRouteHtml(template, {
      path: '/course/高等数学',
      title: '高等数学',
      description: '高等数学课程资料。',
      updated: '2026-03-01',
      codes: ['MATH10011', 'MATH10012'],
      noscriptHtml: '<noscript><main><h1>高等数学</h1></main></noscript>',
    });
    expect(html).toContain('<title>高等数学 · CQU-openlib</title>');
    expect(html).toContain('content="高等数学课程资料。"');
    expect(html).toContain(
      'href="https://cqu-openlib.cn/course/%E9%AB%98%E7%AD%89%E6%95%B0%E5%AD%A6"',
    );
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('property="og:site_name" content="CQU-openlib"');
    expect(html).toContain('property="og:locale" content="zh_CN"');
    expect(html).toContain(
      'property="og:image" content="https://cqu-openlib.cn/assets/logo/openlib-logo.png"',
    );
    expect(html).toContain(
      'property="article:modified_time" content="2026-03-01"',
    );
    expect(html).toContain('name="twitter:title"');
    expect(html).toContain('content="index, follow"');
    expect(html).toContain('application/ld+json');
    expect(html).toContain('"BreadcrumbList"');
    expect(html).toContain('MATH10011, MATH10012');
    expect(html).toContain(
      '<noscript><main><h1>高等数学</h1></main></noscript>',
    );
  });

  it('emits WebSite and Organization JSON-LD on the homepage', () => {
    const jsonLd = buildJsonLd({
      path: '/',
      title: null,
      description: '首页简介',
      ogType: 'website',
    });
    const text = JSON.stringify(jsonLd);
    expect(text).toContain('"@type":"WebSite"');
    expect(text).toContain('"@type":"Organization"');
  });

  it('marks private utility shells as noindex, nofollow without JSON-LD', () => {
    const html = renderRouteHtml(template, {
      path: '/admin',
      title: '维护台',
      description: '维护台。',
      noindex: true,
    });
    expect(html).toContain('content="noindex, nofollow"');
    expect(html).not.toContain('application/ld+json');
  });

  it('marks placeholder pages as noindex, follow without JSON-LD', () => {
    const html = renderRouteHtml(template, {
      path: '/course/占位课程',
      title: '占位课程',
      description: '占位课程。',
      noindex: true,
      robots: 'noindex, follow',
    });
    expect(html).toContain('content="noindex, follow"');
    expect(html).not.toContain('application/ld+json');
  });
});

describe('SEO metadata helpers', () => {
  it('normalizes trailing slashes in canonical URLs', () => {
    expect(canonicalUrl('/course/高等数学/')).toBe(
      'https://cqu-openlib.cn/course/%E9%AB%98%E7%AD%89%E6%95%B0%E5%AD%A6',
    );
    expect(canonicalUrl('/')).toBe('https://cqu-openlib.cn/');
  });

  it('identifies noindex paths consistently', () => {
    expect(isNoindexPath('/admin')).toBe(true);
    expect(isNoindexPath('/admin/emails')).toBe(true);
    expect(isNoindexPath('/42')).toBe(true);
    expect(isNoindexPath('/42/secret')).toBe(true);
    expect(isNoindexPath('/form/upload')).toBe(true);
    expect(isNoindexPath('/course/电路原理')).toBe(false);
  });

  it('extracts clean course summaries with course codes', () => {
    const summary = extractMarkdownSummary(
      [
        '## 攻略',
        '- 相量章节需要使用复数计算器',
        '=== ":l-book:`EE11040`"',
        '    * [教材上册](https://api.cqu-openlib.cn/file?key=abc) - :l-book-open:`电路原理`',
      ].join('\n'),
      '电路原理',
      { isCourse: true, codes: ['EE11040', 'EE21000'] },
    );
    expect(summary).toContain(
      '重庆大学「电路原理」（EE11040 / EE21000）课程资料',
    );
    expect(summary).toContain('相量章节需要使用复数计算器');
    expect(summary).not.toContain(':l-book:');
    expect(summary).not.toContain('api.cqu-openlib.cn');
  });

  it('extracts descriptions from parsed document ASTs on the client', () => {
    const processor = createDocProcessor();
    const md = [
      '---',
      'updated: 2026-01-01',
      '---',
      '# 校园网指南',
      '',
      '本文介绍重庆大学各校区校园网的认证方式、客户端配置与常见故障排查方法。',
    ].join('\n');
    const ast = processor.runSync(
      processor.parse(preprocess(md)),
    ) as unknown as MnRoot;
    const desc = extractDescriptionFromAst(ast, '校园网指南');
    expect(desc).toContain('校园网指南：');
    expect(desc).toContain('认证方式');
  });

  it('does not interpret $ replacement patterns in title, description, or noscriptHtml', () => {
    const html = renderRouteHtml(template, {
      path: '/skill/shell',
      title: 'Shell $& 和 $$ 变量',
      description: "用 $' 和 $& 避免误替换",
      noscriptHtml: '<noscript><p>price $$100 and $&</p></noscript>',
    });
    expect(html).toContain(
      '<title>Shell $&amp; 和 $$ 变量 · CQU-openlib</title>',
    );
    expect(html).toContain('content="用 $&#39; 和 $&amp; 避免误替换"');
    expect(html).toContain('<noscript><p>price $$100 and $&</p></noscript>');
    expect(html.match(/<\/body>/g)).toHaveLength(1);
    expect(html.match(/<\/head>/g)).toHaveLength(1);
  });
});
