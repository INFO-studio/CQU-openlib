const OPEN_FENCE = /^([ \t]*)(`{3,}|~{3,})(.*)$/;
const CLOSE_FENCE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/;
const PLACEHOLDER_LINE = /^([ \t]*)\uE000CQUOL_FENCE_(\d+)\uE000$/;

export type MaskedFence = {
  readonly origCols: number;
  readonly lines: readonly string[];
};

const leadingCols = (indent: string): number =>
  indent.replace(/\t/g, '    ').length;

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

const parseOpenFence = (
  line: string,
): { indent: string; char: '`' | '~'; len: number } | null => {
  const match = OPEN_FENCE.exec(line);
  if (!match) return null;
  const [, indent = '', fence = '', info = ''] = match;
  const char = fence[0] as '`' | '~';
  // CommonMark: backtick fence info strings cannot contain backticks
  // (e.g. ```foo``` on a single line is inline code, not a fenced block).
  if (char === '`' && info.includes('`')) return null;
  return { indent, char, len: fence.length };
};

const isClosingFence = (
  line: string,
  open: { char: '`' | '~'; len: number },
): boolean => {
  const match = CLOSE_FENCE.exec(line);
  if (!match) return false;
  const fence = match[1] ?? '';
  return fence[0] === open.char && fence.length >= open.len;
};

type OpenFence = {
  readonly indent: string;
  readonly char: '`' | '~';
  readonly len: number;
  readonly collected: string[];
};

/**
 * Replace fenced code blocks with single-line placeholders that preserve
 * leading indentation, so downstream text preprocessors never rewrite syntax
 * examples or HTML comments inside code blocks.
 */
export const maskFencedCode = (
  lines: readonly string[],
): { lines: string[]; blocks: MaskedFence[] } => {
  const out: string[] = [];
  const blocks: MaskedFence[] = [];

  const flush = (open: OpenFence) => {
    const id = blocks.length;
    blocks.push({
      origCols: leadingCols(open.indent),
      lines: open.collected,
    });
    out.push(`${open.indent}\uE000CQUOL_FENCE_${id}\uE000`);
  };

  const trailing = lines.reduce<OpenFence | null>((open, line) => {
    if (!open) {
      const opened = parseOpenFence(line);
      if (opened) return { ...opened, collected: [line] };
      out.push(line);
      return null;
    }

    open.collected.push(line);
    if (isClosingFence(line, open)) {
      flush(open);
      return null;
    }
    return open;
  }, null);

  if (trailing) flush(trailing);
  return { lines: out, blocks };
};

/**
 * Restore masked fenced code blocks, applying any outer indentation stripped
 * from the placeholder line by tab/admonition preprocessors.
 */
export const unmaskFencedCode = (
  lines: readonly string[],
  blocks: readonly MaskedFence[],
): string[] =>
  blocks.length === 0
    ? [...lines]
    : lines.flatMap((line) => {
        const match = PLACEHOLDER_LINE.exec(line);
        if (!match) return [line];
        const block = blocks[Number(match[2])];
        if (!block) return [line];
        const strippedCols = Math.max(
          0,
          block.origCols - leadingCols(match[1] ?? ''),
        );
        return strippedCols > 0
          ? block.lines.map((raw) => stripIndentCols(raw, strippedCols))
          : [...block.lines];
      });
