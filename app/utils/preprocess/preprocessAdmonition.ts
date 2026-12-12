import type { Preprocess } from '~/utils/preprocess/index';
import {
  ADMONITION_END,
  ADMONITION_START,
} from '~/utils/preprocess/placeholders';

const HEAD = /^([ \t]*)(?:!!!|\?\?\?\+?)\s+\S+(\s+".*")?\s*$/;

/** Leading visual columns, expanding each tab to 4 spaces. */
const leadingCols = (line: string): number => {
  const m = line.match(/^([ \t]*)/);
  return (m?.[1] ?? '').replace(/\t/g, '    ').length;
};

/** Strip up to `cols` visual columns of leading spaces/tabs from a line. */
const stripIndentCols = (line: string, cols: number): string => {
  const step = (index: number, remaining: number): string => {
    if (remaining <= 0 || index >= line.length) return line.slice(index);
    const ch = line[index];
    if (ch === ' ') return step(index + 1, remaining - 1);
    if (ch === '\t') {
      if (remaining >= 4) return step(index + 1, remaining - 4);
      return `${' '.repeat(4 - remaining)}${line.slice(index + 1)}`;
    }
    return line.slice(index);
  };
  return step(0, cols);
};

/**
 * Fence admonition blocks and un-indent Material's 4-column body.
 *
 * Heads may be `!!!` (always open) or `???` / `???+` (collapsible).
 * Supports both Tab-indented bodies (4-column tab stops) and nested
 * admonitions by tracking open head indents on a stack.
 *
 * Must NOT run a global indent stripper — that flattens nested lists.
 */
const preprocessAdmonition: Preprocess = (lines) => {
  const out: string[] = [];
  /** Visual indents (in original source columns) of currently open heads. */
  const baseStack: number[] = [];

  const emitClose = () => {
    const popped = baseStack.pop();
    if (popped === undefined) return;
    const emittedIndent = Math.max(0, popped - 4 * baseStack.length);
    out.push(`${' '.repeat(emittedIndent)}${ADMONITION_END}`);
  };

  const openHead = (sourceLine: string, sourceIndent: number) => {
    const stripCols = 4 * baseStack.length;
    const emittedIndent = Math.max(0, sourceIndent - stripCols);
    const strippedLine = stripIndentCols(sourceLine, stripCols);
    // Blank line after the head so remark does not soft-break the body into the
    // same paragraph (Material often omits it: `!!! x "t"` then indented body).
    out.push(
      `${' '.repeat(emittedIndent)}${ADMONITION_START}`,
      strippedLine,
      '',
    );
    baseStack.push(sourceIndent);
  };

  const tryOpen = (sourceLine: string): boolean => {
    const head = HEAD.exec(sourceLine);
    if (!head) return false;
    openHead(sourceLine, leadingCols(sourceLine));
    return true;
  };

  for (const cur of lines) {
    if (baseStack.length === 0) {
      if (!tryOpen(cur)) out.push(cur);
      continue;
    }

    if (cur.trim() === '') {
      out.push(cur);
      continue;
    }

    const indent = leadingCols(cur);
    while (
      baseStack.length > 0 &&
      indent < baseStack[baseStack.length - 1]! + 4
    ) {
      emitClose();
    }

    if (tryOpen(cur)) continue;

    if (baseStack.length > 0) {
      // Strip one 4-column level per open admonition so nested lists keep depth.
      out.push(stripIndentCols(cur, 4 * baseStack.length));
      continue;
    }

    out.push(cur);
  }

  while (baseStack.length > 0) emitClose();
  return out;
};

export default preprocessAdmonition;
