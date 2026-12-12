import {
  maskFencedCode,
  unmaskFencedCode,
} from '~/utils/preprocess/maskFencedCode';
import preprocessAdmonition from '~/utils/preprocess/preprocessAdmonition';
import preprocessContentTabs from '~/utils/preprocess/preprocessContentTabs';
import preprocessHtmlBlocks from '~/utils/preprocess/preprocessHtmlBlocks';
import preprocessImageGallery from '~/utils/preprocess/preprocessImageGallery';
import stripHtmlComments from '~/utils/preprocess/stripHtmlComments';

export type Preprocess = (lines: string[]) => string[];

const preprocess = (text: string): string => {
  const rawLines = text.replace(/\r\n/g, '\n').split('\n');
  const { lines, blocks } = maskFencedCode(rawLines);
  // Order matters:
  // 1) tab/collapse groups before other transforms (nesting needs raw indent)
  // 2) isolate HTML so it cannot swallow markers
  // 3) admonition fencing (strips 4-space body only inside !!! blocks)
  // NOTE: no global preprocessTab — it flattened nested markdown lists.
  const preprocesses: Preprocess[] = [
    stripHtmlComments,
    preprocessContentTabs,
    preprocessImageGallery,
    preprocessHtmlBlocks,
    preprocessAdmonition,
  ];
  const processed = preprocesses.reduce((pre, cur) => cur(pre), lines);
  return unmaskFencedCode(processed, blocks).join('\n');
};

export default preprocess;
