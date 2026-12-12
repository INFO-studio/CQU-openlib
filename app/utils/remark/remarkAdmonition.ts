import { match } from 'ts-pattern';
import type { Mn } from '~/types/mdast';
import type {
  MnAdmonition,
  MnAdmonitionType,
} from '~/types/mdast/mnAdmonition';
import type { MnParagraph } from '~/types/mdast/mnParagraph';
import type { MnRoot } from '~/types/mdast/mnRoot';
import type { MnText } from '~/types/mdast/mnText';
import {
  ADMONITION_PATTERN,
  type AdmonitionCollapse,
  collapseFromMarker,
  isValidAdmonitionType,
} from '~/utils/admonition';
import {
  ADMONITION_END,
  ADMONITION_START,
} from '~/utils/preprocess/placeholders';

/**
 * A placeholder nested in a list item keeps whatever indent the list marker did
 * not consume, so compare on the trimmed value.
 */
const isMarker = (n: Mn, marker: string) =>
  n.type === 'html' && n.value?.trim() === marker;

const isStart = (n: Mn) => isMarker(n, ADMONITION_START);

const isEnd = (n: Mn) => isMarker(n, ADMONITION_END);

const HEAD_OPEN_QUOTE = /^(?:!!!|\?\?\?\+?)\s+\S+\s+"/;

const inlineToText = (curs: Mn[]): string =>
  curs
    .map((n) =>
      n.type === 'text' || n.type === 'inlineCode'
        ? (n.value ?? '')
        : 'children' in n && Array.isArray(n.children)
          ? inlineToText(n.children as Mn[])
          : '',
    )
    .join('');

export const extractTitle = (children?: Mn[]): Mn[] => {
  if (!children?.length) return [];
  const firstText = children.find((c) => c.type === 'text') as
    | MnText
    | undefined;
  if (!firstText?.value) return [];
  const headMatch = firstText.value.match(HEAD_OPEN_QUOTE);
  if (!headMatch) return [];
  const quoteStart = headMatch[0].length;

  const fullText = children
    .map((c) => (c.type === 'text' ? (c.value ?? '') : ''))
    .join('');
  const quoteEnd = fullText.lastIndexOf('"');
  if (quoteEnd < quoteStart) return [];

  let charCount = 0;
  const titleNodes: Mn[] = [];
  children.forEach((child) => {
    const nodeText = child.type === 'text' ? (child.value ?? '') : '';
    const start = charCount;
    const end = charCount + nodeText.length;
    charCount = end;

    if (child.type === 'text') {
      const sliceStart = Math.max(0, quoteStart - start);
      const sliceEnd = Math.min(nodeText.length, quoteEnd - start);
      if (sliceStart < sliceEnd) {
        titleNodes.push({
          ...child,
          value: nodeText.slice(sliceStart, sliceEnd),
        });
      }
      return;
    }

    // Zero-width nodes (icon/link/inlineCode) sit at `start`. A node sitting
    // immediately before the closing quote lands at `quoteEnd`, so include
    // `start === quoteEnd` (and pure non-text titles where quoteStart === quoteEnd).
    if (start >= quoteStart && start <= quoteEnd) {
      titleNodes.push(child);
    }
  });

  return titleNodes;
};

type AdmonitionFrame = {
  buffer: Mn[];
  meta: {
    type: MnAdmonitionType;
    title: Mn[];
    collapse?: AdmonitionCollapse;
  } | null;
};

const finalizeFrame = (frame: AdmonitionFrame): Mn[] => {
  if (frame.meta) {
    return [
      {
        type: 'admonition',
        admonitionType: frame.meta.type,
        title: extractTitle(frame.meta.title),
        children: frame.buffer,
        ...(frame.meta.collapse ? { collapse: frame.meta.collapse } : {}),
      } satisfies MnAdmonition,
    ];
  }
  return frame.buffer;
};

const convertAdmonitions = (nodes: Mn[]): Mn[] => {
  const out: Mn[] = [];
  const stack: AdmonitionFrame[] = [];

  const appendToParent = (items: Mn[]) => {
    const parent = stack[stack.length - 1];
    if (parent) parent.buffer.push(...items);
    else out.push(...items);
  };

  const closeTop = () => {
    const frame = stack.pop();
    if (!frame) return;
    appendToParent(finalizeFrame(frame));
  };

  nodes.forEach((cur) => {
    const top = stack[stack.length - 1];
    match({ top, cur })
      .when(
        ({ cur }) => isStart(cur),
        () => {
          stack.push({ buffer: [], meta: null });
        },
      )
      .when(
        ({ top, cur }) => isEnd(cur) && !!top,
        () => {
          closeTop();
        },
      )
      .when(
        ({ top, cur }) =>
          !!top && !top.meta && cur.type === 'paragraph' && !!cur.children,
        ({ top, cur }) => {
          const matchResult = inlineToText(
            (cur as MnParagraph).children ?? [],
          ).match(ADMONITION_PATTERN);

          const marker = matchResult?.[1] ?? '';
          const typeRaw = matchResult?.[2]?.toLowerCase() ?? '';
          if (matchResult && isValidAdmonitionType(typeRaw)) {
            const collapse = collapseFromMarker(marker);
            top!.meta = {
              type: typeRaw as MnAdmonitionType,
              title: (cur as MnParagraph).children ?? [],
              ...(collapse ? { collapse } : {}),
            };
            return;
          }

          top!.buffer.push(cur);
        },
      )
      .when(
        ({ top }) => !!top,
        ({ top, cur }) => {
          top!.buffer.push(cur);
        },
      )
      .otherwise(({ cur }) => {
        out.push(cur);
      });
  });

  while (stack.length > 0) closeTop();
  return out;
};

/**
 * Material allows an admonition inside a list item, where the fold above never
 * looked — `tabs` hides its content in `items[]` for the same reason.
 */
const descend = (nodes: Mn[]): Mn[] =>
  convertAdmonitions(nodes).map((node) => {
    if (node.type === 'tabs' || node.type === 'collapseGroup') {
      for (const item of node.items) {
        item.children = descend(item.children);
      }
      return node;
    }
    if ('children' in node && node.children) {
      (node as { children: Mn[] }).children = descend(node.children as Mn[]);
    }
    return node;
  });

const remarkAdmonition = () => {
  return (tree: MnRoot) => {
    tree.children = descend(tree.children ?? []);
  };
};

export default remarkAdmonition;
