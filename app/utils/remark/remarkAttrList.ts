import type { Mn, MnImage, MnLink, MnRoot, MnText } from '~/types/mdast';

type AttrTarget = MnLink | MnImage;

/** MkDocs / Python-Markdown attribute list. */
const ATTR_LIST_RE = /^\{([.:#][^}]*)\}/;

type ParsedAttrs = {
  className?: string;
  id?: string;
  download?: string | true;
  preview?: boolean;
};

const parseAttrBody = (raw: string): ParsedAttrs => {
  let body = raw.trim();
  if (body.startsWith(':')) body = body.slice(1).trim();

  const out: ParsedAttrs = {};
  const classes: string[] = [];
  const tokenRe =
    /([.#][\w-]+)|([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'{}]+))|([\w-]+)/g;

  for (const match of body.matchAll(tokenRe)) {
    const [, punct, key, dq, sq, bare, flag] = match;
    if (punct) {
      if (punct.startsWith('.')) classes.push(punct.slice(1));
      else if (punct.startsWith('#')) out.id = punct.slice(1);
      continue;
    }
    if (key) {
      const value = dq ?? sq ?? bare ?? '';
      if (key === 'download') out.download = value === '' ? true : value;
      else if (key === 'preview') out.preview = value !== 'false';
      else if (key === 'class')
        classes.push(...value.split(/\s+/).filter(Boolean));
      else if (key === 'id') out.id = value;
      continue;
    }
    if (flag === 'download') out.download = true;
    else if (flag === 'preview') out.preview = true;
  }

  if (classes.length) out.className = classes.join(' ');
  return out;
};

const applyAttrs = (target: AttrTarget, attrs: ParsedAttrs): AttrTarget => {
  const className = attrs.className
    ? target.className
      ? `${target.className} ${attrs.className}`
      : attrs.className
    : target.className;
  const base = {
    ...target,
    ...(className ? { className } : {}),
    ...(attrs.id ? { id: attrs.id } : {}),
  };
  if (base.type === 'link') {
    return attrs.download !== undefined
      ? { ...base, download: attrs.download }
      : base;
  }
  return attrs.preview ? { ...base, preview: true } : base;
};

const isText = (n: Mn): n is MnText => n.type === 'text';
const isAttrTarget = (n: Mn): n is AttrTarget =>
  n.type === 'link' || n.type === 'image';

const consumeAttrLists = (children: Mn[]): Mn[] => {
  const out: Mn[] = [];

  for (const node of children) {
    if (!isText(node)) {
      out.push(node);
      continue;
    }

    let value = node.value;
    while (true) {
      const prev = out[out.length - 1];
      if (!prev || !isAttrTarget(prev)) break;
      const match = value.match(ATTR_LIST_RE);
      if (!match) break;
      out[out.length - 1] = applyAttrs(prev, parseAttrBody(match[1] ?? ''));
      value = value.slice(match[0].length);
    }

    if (value.length) out.push({ type: 'text', value });
  }

  return out;
};

const walk = (nodes?: Mn[]): Mn[] =>
  (nodes ?? []).map((node) => {
    if (node.type === 'tabs' || node.type === 'collapseGroup') {
      return {
        ...node,
        items: node.items.map((item) => ({
          ...item,
          title: consumeAttrLists(walk(item.title)),
          children: consumeAttrLists(walk(item.children)),
        })),
      };
    }

    if (!('children' in node) || !node.children) return node;
    return {
      ...node,
      children: consumeAttrLists(walk(node.children as Mn[])),
    } as Mn;
  });

const remarkAttrList = () => (tree: MnRoot) => {
  tree.children = walk(tree.children ?? []);
};

export default remarkAttrList;
