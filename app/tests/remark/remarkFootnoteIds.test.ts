import { describe, expect, it } from 'vite-plus/test';
import type { Mn, MnFootnoteReference, MnRoot } from '~/types/mdast';
import { createDocProcessor } from '~/utils/docProcessor';
import { assignFootnoteIds } from '~/utils/remark/remarkFootnoteIds';

const astOf = (markdown: string): MnRoot => {
  const processor = createDocProcessor();
  return processor.runSync(processor.parse(markdown)) as unknown as MnRoot;
};

const collectRefs = (nodes: Mn[]): MnFootnoteReference[] =>
  nodes.flatMap((node) => {
    if (node.type === 'footnoteReference') return [node];
    if ('children' in node && Array.isArray(node.children)) {
      return collectRefs(node.children);
    }
    return [];
  });

describe('remarkFootnoteIds', () => {
  it('assigns unique refIds when the same footnote is referenced multiple times', () => {
    const ast = astOf(
      '第一处[^note]与第二处[^note]和第三处[^note]\n\n[^note]: 说明',
    );
    const refs = collectRefs(ast.children ?? []);
    expect(refs.map((ref) => ref.refId)).toEqual([
      'fnref-note',
      'fnref-note-2',
      'fnref-note-3',
    ]);
  });

  it('encodes special characters in footnote identifiers and resets per document', () => {
    const source: MnRoot = {
      type: 'root',
      children: [
        { type: 'footnoteReference', identifier: 'a/b c' },
        { type: 'footnoteReference', identifier: 'a/b c' },
      ],
    };
    const first = assignFootnoteIds(source);
    const second = assignFootnoteIds(source);
    expect(collectRefs(first.children ?? []).map((r) => r.refId)).toEqual([
      'fnref-a%2Fb%20c',
      'fnref-a%2Fb%20c-2',
    ]);
    expect(second).toEqual(first);
  });
});
