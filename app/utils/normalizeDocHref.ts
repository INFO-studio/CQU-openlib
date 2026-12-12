import { cleanPath, decodePathname } from '~/lib/paths';
export const normalizeDocHref = (href: string): string => {
  if (!href) return href;
  if (
    href.startsWith('#') ||
    href.startsWith('mailto:') ||
    href.startsWith('tel:') ||
    href.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(href)
  ) {
    return href;
  }
  const match = href.match(/^([^?#]*)([?#].*)?$/);
  const suffix = match?.[2] ?? '';
  const pathPart = match?.[1] ?? href;
  // `/doc/*` is the static publish tree — keep `.md` so raw markdown URLs work.
  if (pathPart.startsWith('/doc/')) {
    return `${pathPart}${suffix}`;
  }
  const stripped = pathPart.replace(/\.mdx?$/i, '');
  const path =
    stripped === 'index' || stripped === './index' || stripped === '/index'
      ? stripped.startsWith('/')
        ? '/'
        : './'
      : stripped.endsWith('/index')
        ? stripped.slice(0, -'index'.length)
        : stripped;
  return `${path}${suffix}`;
};
export const resolveDocHref = (href: string, baseDir: string): string => {
  const normalized = normalizeDocHref(href);
  if (!normalized) return normalized;
  if (
    normalized.startsWith('#') ||
    normalized.startsWith('mailto:') ||
    normalized.startsWith('tel:') ||
    normalized.startsWith('//') ||
    /^[a-z][a-z0-9+.-]*:/i.test(normalized)
  ) {
    return normalized;
  }
  const match = normalized.match(/^([^?#]*)([?#].*)?$/);
  const pathPart = match?.[1] ?? normalized;
  const suffix = match?.[2] ?? '';
  if (pathPart.startsWith('/')) {
    return `${cleanPath(pathPart)}${suffix}`;
  }
  const base =
    !baseDir || baseDir === '/' ? '/' : `${baseDir.replace(/\/+$/, '')}/`;
  try {
    const url = new URL(pathPart, `https://doc.local${base}`);
    return `${cleanPath(decodePathname(url.pathname))}${suffix}`;
  } catch {
    return `${cleanPath(`/${pathPart}`)}${suffix}`;
  }
};
/**
 * Directory used to resolve relative markdown links/images.
 * Derived from the on-disk doc URL that actually loaded:
 * - `/doc/foo/bar/index.md` → `/foo/bar` (folder index)
 * - `/doc/foo/bar.md` → `/foo` (leaf page; `../` climbs from the parent)
 */
export const baseDirFromDocUrl = (docUrl: string): string => {
  const withoutPrefix = docUrl.replace(/^\/doc\/?/, '');
  const path = withoutPrefix.replace(/\.mdx?$/i, '');
  if (!path || path === 'index') return '/';
  if (path.endsWith('/index')) {
    return cleanPath(`/${path.slice(0, -'/index'.length)}`);
  }
  const slash = path.lastIndexOf('/');
  if (slash === -1) return '/';
  return cleanPath(`/${path.slice(0, slash)}`);
};
