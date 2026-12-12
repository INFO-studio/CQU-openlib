import { match } from 'ts-pattern';
import { truncateDescription } from '~/lib/pageMeta';
import type { Mn, MnRoot } from '~/types/mdast';

const htmlTagPattern = /<[^>]+>/g;

const collectText = (nodes?: Mn[]): string =>
  (nodes ?? [])
    .map((node) =>
      match(node)
        .with({ type: 'yaml' }, { type: 'icon' }, { type: 'code' }, () => '')
        .with({ type: 'text' }, { type: 'inlineCode' }, ({ value }) => value)
        .with({ type: 'html' }, ({ value }) =>
          value.replace(htmlTagPattern, ' '),
        )
        .with({ type: 'image' }, ({ alt }) => alt ?? '')
        .with({ type: 'imageGallery' }, ({ images }) =>
          images.map((image) => image.alt ?? '').join(' '),
        )
        .with({ type: 'tabs' }, { type: 'collapseGroup' }, ({ items }) =>
          items
            .map(
              (item) =>
                `${collectText(item.title)} ${collectText(item.children)}`,
            )
            .join(' '),
        )
        .with(
          { type: 'admonition' },
          ({ title, children }) =>
            `${collectText(title)} ${collectText(children)}`,
        )
        .with({ type: 'break' }, { type: 'thematicBreak' }, () => ' ')
        .otherwise((parent) =>
          'children' in parent && Array.isArray(parent.children)
            ? collectText(parent.children as Mn[])
            : '',
        ),
    )
    .filter(Boolean)
    .join(' ');

export const extractDescriptionFromAst = (
  root: MnRoot,
  title: string | null,
): string | undefined => {
  const blocks = (root.children ?? []).filter(
    (node) =>
      node.type !== 'yaml' && !(node.type === 'heading' && node.depth === 1),
  );
  const summary = collectText(blocks).replace(/\s+/g, ' ').trim();
  if (summary.length < 12) return undefined;
  const prefix = title ? `${title}：` : '';
  const combined =
    prefix && !summary.startsWith(title ?? '')
      ? `${prefix}${summary}`
      : summary;
  return truncateDescription(combined);
};
