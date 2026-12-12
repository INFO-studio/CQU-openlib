import DocLink from '~/components/DocLink';
import { TextLink } from '~/components/ui/link';
import { useDocBase } from '~/contexts/DocBaseContext';
import type { MnLink } from '~/types/mdast';
import { resolveDocHref } from '~/utils/normalizeDocHref';
import { renderNodes } from '~/utils/parser/index';

const SCHEME_RE = /^([a-z][a-z0-9+.-]*):/i;
const SAFE_SCHEMES = new Set(['http', 'https', 'mailto', 'tel']);

const isUnsafeProtocol = (href: string): boolean => {
  const m = SCHEME_RE.exec(href.trim());
  return Boolean(m && !SAFE_SCHEMES.has(m[1]!.toLowerCase()));
};

const isExternal = (href: string) => {
  if (!href) return false;
  if (
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('//') ||
    SCHEME_RE.test(href)
  ) {
    return true;
  }
  return false;
};

/** Static files under /doc — must not go through SPA DocLink. */
const isStaticAsset = (href: string) => {
  if (href.startsWith('/doc/')) return true;
  const path = href.split(/[?#]/)[0] ?? '';
  return /\.(?:png|jpe?g|gif|webp|svg|pdf|zip|rar|7z|mp[34]|wav|docx?|xlsx?|pptx?|txt|csv|md|mdx)$/i.test(
    path,
  );
};

const isApiDownloadLink = (href: string): boolean =>
  /^https?:\/\/api\.cqu-openlib\.cn\//i.test(href);

const externalRel = (href: string): string | undefined => {
  if (!href.startsWith('http')) return undefined;
  return isApiDownloadLink(href)
    ? 'nofollow noopener noreferrer'
    : 'noopener noreferrer';
};

const ParserLink = ({ mn }: { mn: MnLink }) => {
  const base = useDocBase();
  const href = resolveDocHref(mn.url || '', base);
  const children = renderNodes(mn.children);
  const download =
    mn.download === true ? true : mn.download ? mn.download : undefined;
  const className = mn.className
    ? `text-primary no-underline hover:underline ${mn.className}`
    : 'text-primary no-underline hover:underline';

  if (isUnsafeProtocol(href)) {
    return (
      <span id={mn.id} className={mn.className}>
        {children}
      </span>
    );
  }
  if (href.startsWith('#')) {
    return (
      <TextLink href={href} id={mn.id} className={className}>
        {children}
      </TextLink>
    );
  }
  if (download !== undefined || isStaticAsset(href) || isExternal(href)) {
    return (
      <TextLink
        href={href}
        id={mn.id}
        className={className}
        download={download === true ? '' : download}
        target={href.startsWith('http') ? '_blank' : undefined}
        rel={externalRel(href)}
      >
        {children}
      </TextLink>
    );
  }
  return (
    <DocLink path={href} id={mn.id} className={className}>
      {children}
    </DocLink>
  );
};
const parserLink = (mn: MnLink) => <ParserLink mn={mn} />;
export default parserLink;
