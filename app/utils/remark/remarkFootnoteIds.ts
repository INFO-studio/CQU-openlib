import { match } from 'ts-pattern';
import type { Mn, MnRoot } from '~/types/mdast';

export const encodeFootnoteId = (identifier: string): string =>
  encodeURIComponent(identifier.trim());

export const assignFootnoteIds = (root: MnRoot): MnRoot => {
  const counts = new Map<string, number>();
  const nextRefId = (identifier: string): string => {
    const safeId = encodeFootnoteId(identifier);
    const seen = counts.get(safeId) ?? 0;
    counts.set(safeId, seen + 1);
    return seen === 0 ? `fnref-${safeId}` : `fnref-${safeId}-${seen + 1}`;
  };
  const mapNodes = (nodes: Mn[]): Mn[] => nodes.map(mapNode);
  const mapNode = (node: Mn): Mn =>
    match(node)
      .with({ type: 'footnoteReference' }, (ref) => ({
        ...ref,
        refId: nextRefId(ref.identifier),
      }))
      .with({ type: 'tabs' }, { type: 'collapseGroup' }, (group) => ({
        ...group,
        items: group.items.map((item) => ({
          ...item,
          children: mapNodes(item.children),
        })),
      }))
      .otherwise((parent) =>
        'children' in parent && Array.isArray(parent.children)
          ? ({ ...parent, children: mapNodes(parent.children) } as Mn)
          : parent,
      );
  return {
    ...root,
    ...(root.children ? { children: mapNodes(root.children) } : {}),
  };
};

const remarkFootnoteIds = () => (tree: MnRoot) => {
  tree.children = assignFootnoteIds(tree).children;
};

export default remarkFootnoteIds;
