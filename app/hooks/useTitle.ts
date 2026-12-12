import { useRouterState } from '@tanstack/react-router';
import { useEffect } from 'react';
import {
  canonicalUrl,
  defaultDescription,
  formatTitle,
  isNoindexPath,
  SITE_IMAGE,
  SITE_LOCALE,
  SITE_TITLE,
} from '~/lib/pageMeta';
import { cleanPath, decodePathname } from '~/lib/paths';

export { formatTitle } from '~/lib/pageMeta';

export type UseTitleOptions = {
  robots?: string;
  ogType?: 'website' | 'article';
  updated?: string;
};

const metaElement = (selector: string): HTMLMetaElement => {
  const existing = document.head.querySelector<HTMLMetaElement>(selector);
  if (existing) return existing;
  const created = document.createElement('meta');
  const matched = selector.match(/meta\[([^=]+)="([^"]+)"\]/);
  if (matched) created.setAttribute(matched[1]!, matched[2]!);
  document.head.appendChild(created);
  return created;
};

const setMeta = (selector: string, attribute: string, value: string) => {
  metaElement(selector).setAttribute(attribute, value);
};

const removeMeta = (selector: string) => {
  document.head.querySelector(selector)?.remove();
};

const canonicalElement = (): HTMLLinkElement => {
  const existing = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]',
  );
  if (existing) return existing;
  const created = document.createElement('link');
  created.rel = 'canonical';
  document.head.appendChild(created);
  return created;
};

const setCanonical = (href: string) => {
  canonicalElement().href = href;
};

export const useTitle = (
  title: string | null | undefined,
  description?: string,
  options?: UseTitleOptions,
): void => {
  const pathname = useRouterState({
    select: (state) => cleanPath(decodePathname(state.location.pathname)),
  });
  const robots = options?.robots;
  const ogType = options?.ogType;
  const updated = options?.updated;

  useEffect(() => {
    if (title === undefined) return;
    const formatted = formatTitle(title);
    const resolvedDescription = description ?? defaultDescription(title);
    const canonical = canonicalUrl(pathname);
    const resolvedRobots =
      robots ??
      (isNoindexPath(pathname) ? 'noindex, nofollow' : 'index, follow');
    const resolvedOgType = ogType ?? 'website';

    document.title = formatted;
    setMeta('meta[name="description"]', 'content', resolvedDescription);
    setMeta('meta[name="robots"]', 'content', resolvedRobots);
    setMeta('meta[property="og:title"]', 'content', formatted);
    setMeta('meta[property="og:description"]', 'content', resolvedDescription);
    setMeta('meta[property="og:type"]', 'content', resolvedOgType);
    setMeta('meta[property="og:url"]', 'content', canonical);
    setMeta('meta[property="og:site_name"]', 'content', SITE_TITLE);
    setMeta('meta[property="og:locale"]', 'content', SITE_LOCALE);
    setMeta('meta[property="og:image"]', 'content', SITE_IMAGE);
    setMeta('meta[name="twitter:card"]', 'content', 'summary');
    setMeta('meta[name="twitter:title"]', 'content', formatted);
    setMeta('meta[name="twitter:description"]', 'content', resolvedDescription);
    setMeta('meta[name="twitter:image"]', 'content', SITE_IMAGE);
    if (resolvedOgType === 'article' && updated) {
      setMeta('meta[property="article:modified_time"]', 'content', updated);
    } else {
      removeMeta('meta[property="article:modified_time"]');
    }
    setCanonical(canonical);
  }, [description, ogType, pathname, robots, title, updated]);
};
