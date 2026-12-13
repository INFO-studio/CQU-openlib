import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it } from 'vite-plus/test';
import type { Mn, MnTabs } from '~/types/mdast';
import { createDocProcessor } from '~/utils/docProcessor';
import preprocess from '~/utils/preprocess';
import {
  remarkAttrList,
  remarkContentTabs,
  remarkDisableIndentedCode,
  remarkFormatting,
  remarkIcon,
  removePosition,
} from '~/utils/remark';

const toAst = async (source: string): Promise<Mn> => {
  const processor = unified()
    .use(remarkDisableIndentedCode)
    .use(remarkParse)
    .use(remarkFrontmatter)
    .use(remarkGfm)
    .use(remarkContentTabs)
    .use(remarkAttrList)
    .use(remarkFormatting)
    .use(remarkIcon);
  return removePosition(
    (await processor.run(processor.parse(preprocess(source)))) as Mn,
  );
};
const firstTabs = (node: Mn): MnTabs | null => {
  if (node.type === 'tabs') return node;
  if ('children' in node && Array.isArray(node.children)) {
    for (const child of node.children) {
      const found = firstTabs(child as Mn);
      if (found) return found;
    }
  }
  return null;
};
const tabTitleText = (tabs: MnTabs, index: number): string => {
  return (tabs.items[index]?.title ?? [])
    .map((n) => {
      if (n.type === 'text') return n.value ?? '';
      if (n.type === 'inlineCode') return n.value ?? '';
      if (n.type === 'icon') return `:${n.icon}:`;
      return '';
    })
    .join('');
};

const titleHasFallbackTab = (tabs: MnTabs) =>
  tabs.items.some(
    (item) =>
      item.title.length === 1 &&
      item.title[0]?.type === 'text' &&
      item.title[0].value === 'Tab',
  );

describe('nested content tabs', () => {
  it('preserves 3-level nesting from indent', async () => {
    const md = [
      '=== "外"',
      '    === "中"',
      '        === "内"',
      '            hello',
      '',
    ].join('\n');
    const ast = await toAst(md);
    const outer = firstTabs(ast);
    expect(outer).toBeTruthy();
    expect(tabTitleText(outer!, 0)).toContain('外');
    const mid = firstTabs({
      type: 'root',
      children: outer!.items[0]!.children,
    } as Mn);
    expect(mid).toBeTruthy();
    expect(tabTitleText(mid!, 0)).toContain('中');
    const inner = firstTabs({
      type: 'root',
      children: mid!.items[0]!.children,
    } as Mn);
    expect(inner).toBeTruthy();
    expect(tabTitleText(inner!, 0)).toContain('内');
  });
  it('parses 重庆大学视觉形象 nested tabs', async () => {
    const raw = readFileSync(
      resolve('public/doc/academic/重庆大学视觉形象.md'),
      'utf8',
    );
    const ast = await toAst(raw);
    const outer = firstTabs(ast);
    expect(outer).toBeTruthy();
    const titles = (outer?.items ?? []).map((_, i) => tabTitleText(outer!, i));
    expect(titles.some((t) => t.includes('校徽'))).toBe(true);
    expect(titles.some((t) => t.includes('中文校名'))).toBe(true);
    expect(titles.some((t) => t.includes('组合'))).toBe(true);
    const badge = outer!.items.find((item) =>
      item.title.some((n) => n.type === 'text' && n.value?.includes('校徽')),
    );
    expect(badge).toBeTruthy();
    const nested = firstTabs({
      type: 'root',
      children: badge!.children,
    } as Mn);
    expect(nested).toBeTruthy();
    expect(nested!.items.length).toBeGreaterThanOrEqual(2);
    const nestedTitles = nested!.items.map((_, i) => tabTitleText(nested!, i));
    expect(nestedTitles.some((t) => t.includes('蓝色'))).toBe(true);
    expect(nestedTitles.some((t) => t.includes('黑色'))).toBe(true);

    const dump = JSON.stringify(ast);
    expect(dump).not.toContain('{:download=');
    expect(dump).toContain('"download":"校徽_蓝色_1024x1024.png"');
  });

  it('keeps icon+backtick course codes as tab titles (高等数学)', async () => {
    const md = [
      '=== ":l-book:`MATH10821`"',
      '    * 上册',
      '=== ":l-book:`MATH10822`"',
      '    * 下册',
      '',
    ].join('\n');
    const ast = await toAst(md);
    const tabs = firstTabs(ast);
    expect(tabs).toBeTruthy();
    expect(tabs!.items).toHaveLength(2);
    expect(titleHasFallbackTab(tabs!)).toBe(false);
    expect(tabTitleText(tabs!, 0)).toBe(':l-book:MATH10821');
    expect(tabTitleText(tabs!, 1)).toBe(':l-book:MATH10822');
    expect(tabs!.items[0]!.title).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'icon', icon: 'l-book' }),
        expect.objectContaining({ type: 'inlineCode', value: 'MATH10821' }),
      ]),
    );
  });

  it('parses public/doc/course/高等数学.md without fallback Tab titles', async () => {
    const raw = readFileSync(resolve('public/doc/course/高等数学.md'), 'utf8');
    const ast = await toAst(raw);
    const tabs = firstTabs(ast);
    expect(tabs).toBeTruthy();
    expect(tabs!.items.length).toBeGreaterThanOrEqual(2);
    expect(titleHasFallbackTab(tabs!)).toBe(false);
    expect(tabTitleText(tabs!, 0)).toContain('MATH10821');
    expect(tabTitleText(tabs!, 1)).toContain('MATH10822');
  });

  it('keeps plain-text tab body out of the title (FiraCode 安装)', async () => {
    const md = [
      '## 2. 安装',
      '=== "简洁版"',
      '    下载后打开，点击 `安装字体` 等类似字样即可安装成功',
      '=== "完整版"',
      '    下载后解压并打开内部某一文件夹（推荐为 `ttf` 文件夹）的全部文件，逐一点击 `安装字体` 等类似字样即可安装成功',
      '',
    ].join('\n');
    const ast = await toAst(md);
    const tabs = firstTabs(ast);
    expect(tabs).toBeTruthy();
    expect(tabTitleText(tabs!, 0)).toBe('简洁版');
    expect(tabTitleText(tabs!, 1)).toBe('完整版');
    expect(tabTitleText(tabs!, 0)).not.toContain('下载后');
    expect(tabTitleText(tabs!, 1)).not.toContain('下载后');
    const body0 = JSON.stringify(tabs!.items[0]!.children);
    const body1 = JSON.stringify(tabs!.items[1]!.children);
    expect(body0).toContain('下载后打开');
    expect(body0).toContain('安装字体');
    expect(body1).toContain('下载后解压');
    expect(body1).toContain('ttf');
  });

  it('nests multi-level content tabs, collapses, and galleries inside an indented admonition (程序设计进阶实践)', () => {
    const processor = createDocProcessor();
    const raw = readFileSync(
      resolve('public/doc/course/程序设计进阶实践.md'),
      'utf8',
    );
    const ast = processor.runSync(
      processor.parse(preprocess(raw)),
    ) as unknown as Mn;

    const courseTabs = firstTabs(ast);
    expect(courseTabs).toBeTruthy();
    const firstCourseChildren = courseTabs!.items[0]!.children;

    // Only the bullet list and the collapsible admonition should sit directly under CST23103
    const admonition = firstCourseChildren.find((n) => n.type === 'admonition');
    expect(admonition).toBeTruthy();
    if (admonition?.type !== 'admonition') {
      throw new Error('expected admonition');
    }
    expect(admonition.collapse).toBe('closed');
    expect(firstCourseChildren.some((n) => n.type === 'tabs')).toBe(false);

    // The "知识点 / 周练习" tabs must live inside the admonition body
    const innerTabs = firstTabs({
      type: 'root',
      children: admonition.children,
    } as Mn);
    expect(innerTabs).toBeTruthy();
    expect(tabTitleText(innerTabs!, 0)).toBe('知识点');
    expect(tabTitleText(innerTabs!, 1)).toBe('周练习');

    // Also verify collapseGroup and imageGallery stay inside an indented admonition
    const mixed = [
      '=== "外层"',
      '    ??? note "折叠提示"',
      '        ^^^ 子折叠一',
      '            内容一',
      '        <ImageGallery>',
      '        ![图注](/assets/doc/demo.webp){:preview}',
      '        </ImageGallery>',
      '=== "第二项"',
      '    末尾',
    ].join('\n');
    const mixedAst = processor.runSync(
      processor.parse(preprocess(mixed)),
    ) as unknown as Mn;
    const outer = firstTabs(mixedAst)!;
    expect(outer.items).toHaveLength(2);
    const nestedAdm = outer.items[0]!.children.find(
      (n) => n.type === 'admonition',
    );
    expect(nestedAdm?.type).toBe('admonition');
    if (nestedAdm?.type !== 'admonition') {
      throw new Error('expected admonition');
    }
    expect((nestedAdm.children ?? []).map((n) => n.type)).toEqual([
      'collapseGroup',
      'imageGallery',
    ]);
  });
});
