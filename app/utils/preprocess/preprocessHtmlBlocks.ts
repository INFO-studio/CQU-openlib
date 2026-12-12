import type { Preprocess } from '~/utils/preprocess/index';

/**
 * MkDocs/Material often embeds <figure> / <center> HTML.
 * CommonMark HTML blocks (type 6) run until a blank line, so a multi-line
 * <figure> swallows the inner `![...](...)` and it never becomes an image
 * node. Convert known patterns to markdown and isolate leftover HTML.
 */
const FIGURE_OPEN = /^\s*<figure\b[^>]*>/i;
const FIGURE_CLOSE = /<\/figure>/i;
const CENTER_IMG =
  /^\s*<center>\s*<img\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/center>\s*$/i;

const extractMdImage = (block: string): string | null => {
  const md = block.match(/!\[([^\]]*)\]\(([^)\s]+)\)(\{[^}]+\})?/);
  if (md) return `![${md[1]}](${md[2]})${md[3] ?? ''}`;
  const img = block.match(/<img\b[^>]*src=["']([^"']+)["'][^>]*>/i);
  if (img) {
    const alt = block.match(/\balt=["']([^"']*)["']/i)?.[1] ?? '';
    return `![${alt}](${img[1]})`;
  }
  return null;
};

const extractFigcaption = (block: string): string | null => {
  const m = block.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i);
  if (!m) return null;
  const text = m[1].replace(/<[^>]+>/g, '').trim();
  return text || null;
};

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Centered muted caption — keeps figcaption semantics without a real <figure>. */
const figcaptionMarkdown = (indent: string, caption: string): string =>
  `${indent}<p class="docs-figcaption">${escapeHtml(caption)}</p>`;

/**
 * Visual-identity pages wrap previews in `.cqu-logo-container` (gray box).
 * Keep that wrapper as a single-line HTML block so CommonMark does not
 * swallow the image, and so CSS background still applies.
 */
const logoContainerHtml = (indent: string, image: string): string | null => {
  const m = image.match(/^!\[([^\]]*)\]\(([^)\s]+)\)(?:\{([^}]+)\})?$/);
  if (!m) return null;
  const [, alt, src, attrs = ''] = m;
  const classNames = [...attrs.matchAll(/\.([A-Za-z0-9_-]+)/g)].map(
    (x) => x[1],
  );
  const cls = classNames.length ? ` class="${classNames.join(' ')}"` : '';
  return `${indent}<div class="cqu-logo-container"><img${cls} src="${src}" alt="${escapeHtml(alt)}" /></div>`;
};

const preprocessHtmlBlocks: Preprocess = (lines) => {
  const out: string[] = [];

  const pushIsolated = (line: string) => {
    if (out.length && out[out.length - 1] !== '') out.push('');
    out.push(line);
    out.push('');
  };

  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i];
    const indent = cur.match(/^\s*/)?.[0] ?? '';

    if (FIGURE_OPEN.test(cur)) {
      let end = i;
      while (end < lines.length && !FIGURE_CLOSE.test(lines[end]!)) {
        end += 1;
      }
      if (end >= lines.length) {
        // Unclosed <figure>: leave as-is so trailing document content is not swallowed.
        out.push(cur);
        continue;
      }
      const block = lines.slice(i, end + 1).join('\n');
      i = end;
      const image = extractMdImage(block);
      const caption = extractFigcaption(block);
      if (image) {
        const wrapped = /class=["'][^"']*\bcqu-logo-container\b/.test(block)
          ? logoContainerHtml(indent, image)
          : null;
        pushIsolated(wrapped ?? `${indent}${image}`);
        if (caption) pushIsolated(figcaptionMarkdown(indent, caption));
      } else {
        pushIsolated(`${indent}${block.trim()}`);
      }
      continue;
    }

    const center = cur.match(CENTER_IMG);
    if (center) {
      const alt = cur.match(/\balt=["']([^"']*)["']/i)?.[1] ?? '';
      pushIsolated(`${indent}![${alt}](${center[1]})`);
      continue;
    }

    // Any other single-line HTML element: keep indent and isolate so it cannot
    // swallow following tab/admonition markers or break enclosing indented blocks.
    if (/^\s*<[a-zA-Z][^>]*>[\s\S]*<\/[a-zA-Z][^>]*>\s*$/.test(cur)) {
      pushIsolated(`${indent}${cur.trim()}`);
      continue;
    }

    out.push(cur);
  }

  return out;
};

export default preprocessHtmlBlocks;
