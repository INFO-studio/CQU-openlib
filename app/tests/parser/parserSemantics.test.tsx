import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import type { MnRoot } from '~/types/mdast';
import { createDocProcessor } from '~/utils/docProcessor';
import parser from '~/utils/parser';

const renderMarkdown = (markdown: string): string => {
  const processor = createDocProcessor();
  const ast = processor.runSync(processor.parse(markdown)) as unknown as MnRoot;
  return renderToStaticMarkup(parser(ast));
};

describe('parser semantics', () => {
  it('renders markdown table header inside thead with scope="col"', () => {
    const html = renderMarkdown('| 课程 | 学分 |\n| --- | --- |\n| 高数 | 5 |');
    expect(html).toContain('<thead>');
    expect(html).toMatch(/<thead><tr[^>]*><th[^>]*scope="col"/);
    expect(html).toContain('<tbody>');
    expect(html).toContain('高数');
  });

  it('renders deduplicated footnote ref ids and accessible back-link', () => {
    const html = renderMarkdown('甲[^1] 乙[^1]\n\n[^1]: 脚注正文');
    expect(html).toContain('id="fnref-1"');
    expect(html).toContain('id="fnref-1-2"');
    expect(html).toContain('id="fn-1"');
    expect(html).toContain('aria-label="返回正文"');
  });

  it('renders GFM task list checkboxes while keeping normal list items plain', () => {
    const html = renderMarkdown('- [x] 已完成\n- [ ] 未完成\n- 普通项');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('aria-label="已完成"');
    expect(html).toContain('aria-label="未完成"');
    expect(html).toContain('disabled=""');
    expect((html.match(/checked=""/g) ?? []).length).toBe(1);
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(2);
  });

  it('blocks unsafe link protocols while preserving #anchor links and #id attrs', () => {
    const html = renderMarkdown(
      '[危险](javascript:alert(1)) [锚点](#sec){#my-link}',
    );
    expect(html).not.toContain('javascript:');
    expect(html).toContain('<span>危险</span>');
    expect(html).toContain('href="#sec"');
    expect(html).toContain('id="my-link"');
  });
});
