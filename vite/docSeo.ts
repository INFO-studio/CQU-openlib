import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import type { Plugin } from 'vite';
import { parseDocument } from 'yaml';
import { FORM_META, FORM_SLUGS } from '../app/lib/formTypes';
import {
  NAV_SECTIONS,
  SITE_NAV_ITEMS,
  sectionForPath,
  titleFromPath,
} from '../app/lib/nav';
import {
  canonicalUrl,
  courseDescriptionPrefix,
  defaultDescription,
  formatTitle,
  isNoindexPath,
  SITE_ALT_NAME,
  SITE_DESCRIPTION,
  SITE_IMAGE,
  SITE_LOCALE,
  SITE_ORIGIN,
  SITE_TITLE,
  truncateDescription,
} from '../app/lib/pageMeta';

type Frontmatter = {
  title?: string | null;
  description?: string;
  updated?: string;
  placeholder?: string;
  keywords?: string[];
};

export type RouteMeta = {
  path: string;
  title: string | null;
  description: string;
  updated?: string;
  noindex?: boolean;
  robots?: string;
  ogType?: 'website' | 'article';
  codes?: string[];
  keywords?: string[];
  noscriptHtml?: string;
};

type CourseCodesMeta = {
  courses?: Record<string, { codes?: string[] }>;
};

const frontmatterPattern = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const dailyChangelogPattern = /^\/sundry\/更新日志\/.+/;
const GITHUB_URL = 'https://github.com/INFO-studio/CQU-openlib';

const parseFrontmatter = (
  source: string,
): { frontmatter: Frontmatter; body: string } => {
  const matched = source.match(frontmatterPattern);
  const yaml = matched?.[1];
  const body = matched ? source.slice(matched[0].length) : source;
  if (!yaml) return { frontmatter: {}, body };
  const parsed = parseDocument(yaml);
  if (parsed.errors.length) throw new Error(parsed.errors[0]?.message);
  const value = parsed.toJS({ maxAliasCount: 0 });
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { frontmatter: {}, body };
  }
  const data = value as Record<string, unknown>;
  const search =
    data.search &&
    typeof data.search === 'object' &&
    !Array.isArray(data.search)
      ? (data.search as Record<string, unknown>)
      : undefined;
  const keywords = Array.isArray(search?.keywords)
    ? search.keywords.filter((item): item is string => typeof item === 'string')
    : undefined;
  const updated =
    typeof data.updated === 'string' && isoDatePattern.test(data.updated.trim())
      ? data.updated.trim()
      : undefined;
  return {
    frontmatter: {
      title:
        data.title === null || typeof data.title === 'string'
          ? data.title
          : undefined,
      description:
        typeof data.description === 'string' && data.description.trim()
          ? data.description.trim()
          : undefined,
      updated,
      placeholder:
        typeof data.placeholder === 'string' && data.placeholder.trim()
          ? data.placeholder.trim()
          : undefined,
      keywords,
    },
    body,
  };
};

const loadCourseCodes = (root: string): Map<string, string[]> => {
  const file = join(root, 'metadata', 'course-codes.json');
  if (!existsSync(file)) return new Map();
  const raw = JSON.parse(readFileSync(file, 'utf8')) as CourseCodesMeta;
  return new Map(
    Object.entries(raw.courses ?? {}).flatMap(([path, entry]) =>
      entry.codes?.length ? [[path, entry.codes] as const] : [],
    ),
  );
};

const walkMarkdown = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    const file = join(dir, entry.name);
    if (entry.isDirectory()) return walkMarkdown(file);
    return /\.mdx?$/i.test(entry.name) ? [file] : [];
  });

const routeFromFile = (docRoot: string, file: string): string => {
  const rel = relative(docRoot, file).replace(/\\/g, '/');
  if (rel === 'index.md') return '/';
  if (rel.endsWith('/index.md')) return `/${rel.slice(0, -'/index.md'.length)}`;
  return `/${rel.replace(/\.mdx?$/i, '')}`;
};

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char]!,
  );

const safeJsonLd = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, '\\u003c');

const cleanInlineMarkdown = (text: string): string =>
  text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/:l-[a-z0-9-]+:/gi, '')
    .replace(/\{(?:==|--|\+\+|~~)([\s\S]*?)(?:==|--|\+\+|~~)\}/g, '$1')
    .replace(/\{\.[^}]+\}/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export const extractMarkdownSummary = (
  markdownBody: string,
  title: string | null,
  options?: { isCourse?: boolean; codes?: readonly string[] },
): string => {
  const withoutCode = markdownBody.replace(/```[\s\S]*?```/g, ' ');
  const lines = withoutCode
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => {
      if (!line) return false;
      if (/^#{1}\s+/.test(line)) return false;
      if (/^[-*_]{3,}$/.test(line)) return false;
      if (/^\|?[\s:-]+\|[\s|:-]*$/.test(line)) return false;
      return true;
    })
    .map((line) => {
      const tabMatch = line.match(/^===\s+"([^"]+)"/);
      if (tabMatch) return cleanInlineMarkdown(tabMatch[1]!);
      const admMatch = line.match(/^!!!\s+\w+(?:\s+"([^"]+)")?/);
      if (admMatch) return admMatch[1] ? cleanInlineMarkdown(admMatch[1]) : '';
      return cleanInlineMarkdown(
        line
          .replace(/^#{2,6}\s+/, '')
          .replace(/^[-*+]\s+/, '')
          .replace(/^\d+\.\s+/, '')
          .replace(/^>\s*/, '')
          .replace(/^\|+|\|+$/g, '')
          .replace(/\|/g, ' '),
      );
    })
    .filter(Boolean);

  const excerpt = lines.join(' ').replace(/\s+/g, ' ').trim();
  if (options?.isCourse && title) {
    const prefix = courseDescriptionPrefix(title, options.codes);
    if (!excerpt) return `${prefix}，收录教材、笔记、课件与试卷等资源。`;
    return truncateDescription(`${prefix}：${excerpt}`);
  }
  if (!excerpt || excerpt.length < 12) return defaultDescription(title);
  const prefix = title ? `${title}：` : '';
  const combined =
    prefix && !excerpt.startsWith(title ?? '')
      ? `${prefix}${excerpt}`
      : excerpt;
  return truncateDescription(combined);
};

const resolveInternalDocLink = (
  rawHref: string,
  currentDir: string,
): string | null => {
  const href = rawHref.trim().split('#')[0]?.split('?')[0] ?? '';
  if (
    !href ||
    /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href) ||
    href.startsWith('/doc/') ||
    href.startsWith('/assets/')
  ) {
    return null;
  }
  const normalized = href.startsWith('/')
    ? posix.normalize(href)
    : posix.normalize(posix.join('/', currentDir, href));
  if (
    normalized.startsWith('/..') ||
    /\.(?:png|jpe?g|gif|webp|svg|pdf|zip|rar|7z|docx?|xlsx?|pptx?)$/i.test(
      normalized,
    )
  ) {
    return null;
  }
  const withoutExt = normalized.replace(/\.mdx?$/i, '');
  if (withoutExt === '/index') return '/';
  if (withoutExt.endsWith('/index')) {
    return withoutExt.slice(0, -'/index'.length) || '/';
  }
  return withoutExt || '/';
};

const extractNoscriptLinks = (
  markdownBody: string,
  currentDir: string,
): Array<{ label: string; href: string }> => {
  const seen = new Set<string>();
  return [...markdownBody.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)]
    .flatMap(([, rawLabel, rawHref]) => {
      const target = resolveInternalDocLink(rawHref ?? '', currentDir);
      const label = cleanInlineMarkdown(rawLabel ?? '');
      if (!target || !label || seen.has(target) || isNoindexPath(target)) {
        return [];
      }
      seen.add(target);
      return [{ label, href: target }];
    })
    .slice(0, 24);
};

const buildNoscriptHtml = (
  title: string,
  markdownBody: string,
  relFile: string,
): string => {
  const dir = dirname(relFile).replace(/\\/g, '/');
  const currentDir = dir === '.' ? '' : dir;
  const navLinks = SITE_NAV_ITEMS.map(
    (item) =>
      `<a href="${escapeHtml(item.path)}">${escapeHtml(item.label)}</a>`,
  ).join(' ');
  const bodyBlocks = markdownBody
    .replace(/```[\s\S]*?```/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(
      (line) => line && !/^#{1}\s+/.test(line) && !/^[-*_]{3,}$/.test(line),
    )
    .map((line) => {
      const heading = line.match(/^(#{2,3})\s+(.+)$/);
      if (heading) {
        const text = cleanInlineMarkdown(heading[2]!);
        return text ? `<h2>${escapeHtml(text)}</h2>` : '';
      }
      const tabMatch = line.match(/^===\s+"([^"]+)"/);
      if (tabMatch) {
        const text = cleanInlineMarkdown(tabMatch[1]!);
        return text ? `<h3>${escapeHtml(text)}</h3>` : '';
      }
      const text = cleanInlineMarkdown(
        line
          .replace(/^#{4,6}\s+/, '')
          .replace(/^[-*+]\s+/, '')
          .replace(/^\d+\.\s+/, '')
          .replace(/^!!!\s+\w+\s*/, '')
          .replace(/^>\s*/, ''),
      );
      return text ? `<p>${escapeHtml(text)}</p>` : '';
    })
    .filter(Boolean);

  const limitedBlocks = bodyBlocks.reduce<{ items: string[]; length: number }>(
    (acc, block) => {
      if (acc.length >= 2000) return acc;
      return {
        items: [...acc.items, block],
        length: acc.length + block.length,
      };
    },
    { items: [], length: 0 },
  ).items;

  const links = extractNoscriptLinks(markdownBody, currentDir);
  const linkSection = links.length
    ? `<nav aria-label="相关页面"><ul>${links
        .map(
          (link) =>
            `<li><a href="${escapeHtml(encodeURI(link.href))}">${escapeHtml(link.label)}</a></li>`,
        )
        .join('')}</ul></nav>`
    : '';

  return `<noscript><header><nav aria-label="主导航"><a href="/">${SITE_TITLE}</a> ${navLinks}</nav></header><main><article><h1>${escapeHtml(title)}</h1>${limitedBlocks.join('')}${linkSection}</article></main></noscript>`;
};

const buildBreadcrumbs = (
  path: string,
  title: string | null,
): Array<{ name: string; item: string }> => {
  if (path === '/') return [];
  const segments = path.split('/').filter(Boolean);
  const section = sectionForPath(path);
  const crumbs: Array<{ name: string; item: string }> = [
    { name: '首页', item: canonicalUrl('/') },
  ];
  const mapped = segments.map((segment, index) => {
    const partial = `/${segments.slice(0, index + 1).join('/')}`;
    const isLast = index === segments.length - 1;
    const name =
      index === 0 && section
        ? section.label
        : isLast && title
          ? title
          : segment;
    return { name, item: canonicalUrl(partial) };
  });
  return [...crumbs, ...mapped];
};

export const buildJsonLd = (
  meta: RouteMeta,
): Record<string, unknown> | null => {
  const robots =
    meta.robots ?? (meta.noindex ? 'noindex, nofollow' : 'index, follow');
  if (robots.startsWith('noindex')) return null;

  const canonical = canonicalUrl(meta.path);
  const websiteId = `${SITE_ORIGIN}/#website`;
  const orgId = `${SITE_ORIGIN}/#organization`;

  if (meta.path === '/') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': websiteId,
          url: canonical,
          name: SITE_TITLE,
          alternateName: SITE_ALT_NAME,
          description: meta.description || SITE_DESCRIPTION,
          inLanguage: 'zh-CN',
          publisher: { '@id': orgId },
        },
        {
          '@type': 'Organization',
          '@id': orgId,
          name: SITE_TITLE,
          alternateName: SITE_ALT_NAME,
          url: SITE_ORIGIN,
          logo: SITE_IMAGE,
          sameAs: [GITHUB_URL],
        },
      ],
    };
  }

  const breadcrumbs = buildBreadcrumbs(meta.path, meta.title);
  const pageType = meta.ogType === 'article' ? 'Article' : 'WebPage';
  const keywordList = [...(meta.codes ?? []), ...(meta.keywords ?? [])].filter(
    Boolean,
  );

  const pageNode: Record<string, unknown> = {
    '@type': pageType,
    '@id': `${canonical}#webpage`,
    url: canonical,
    name: formatTitle(meta.title),
    headline: meta.title ?? SITE_TITLE,
    description: meta.description,
    inLanguage: 'zh-CN',
    isPartOf: { '@id': websiteId },
    ...(meta.updated ? { dateModified: meta.updated } : {}),
    ...(keywordList.length ? { keywords: keywordList.join(', ') } : {}),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      pageNode,
      ...(breadcrumbs.length
        ? [
            {
              '@type': 'BreadcrumbList',
              itemListElement: breadcrumbs.map((crumb, index) => ({
                '@type': 'ListItem',
                position: index + 1,
                name: crumb.name,
                item: crumb.item,
              })),
            },
          ]
        : []),
    ],
  };
};

export const renderRouteHtml = (template: string, meta: RouteMeta): string => {
  const title = formatTitle(meta.title);
  const canonical = canonicalUrl(meta.path);
  const robots =
    meta.robots ?? (meta.noindex ? 'noindex, nofollow' : 'index, follow');
  const ogType = meta.ogType ?? (meta.path === '/' ? 'website' : 'article');
  const jsonLd = buildJsonLd(meta);
  const head = [
    `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    `<meta name="robots" content="${escapeHtml(robots)}" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta property="og:url" content="${escapeHtml(canonical)}" />`,
    `<meta property="og:site_name" content="${SITE_TITLE}" />`,
    `<meta property="og:locale" content="${SITE_LOCALE}" />`,
    `<meta property="og:image" content="${SITE_IMAGE}" />`,
    ...(ogType === 'article' && meta.updated
      ? [
          `<meta property="article:modified_time" content="${escapeHtml(meta.updated)}" />`,
        ]
      : []),
    '<meta name="twitter:card" content="summary" />',
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${SITE_IMAGE}" />`,
    ...(jsonLd
      ? [`<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>`]
      : []),
  ].join('\n    ');

  const withHead = template
    .replace(
      /<title>[\s\S]*?<\/title>/,
      () => `<title>${escapeHtml(title)}</title>`,
    )
    .replace(
      /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/i,
      () =>
        `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    )
    .replace('</head>', () => `    ${head}\n  </head>`);

  return meta.noscriptHtml
    ? withHead.replace('</body>', () => `    ${meta.noscriptHtml}\n  </body>`)
    : withHead;
};

const writeRoute = (outDir: string, html: string, path: string): void => {
  const file =
    path === '/'
      ? join(outDir, 'index.html')
      : join(outDir, path.slice(1), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html, 'utf8');
};

const malformedPathRecovery = `
    <script>
      (() => {
        const decode = (value, remaining = 3) => {
          if (remaining <= 0) return value;
          try {
            const next = decodeURIComponent(value);
            return next === value ? value : decode(next, remaining - 1);
          } catch { return value; }
        };
        const canonical = encodeURI(decode(location.pathname));
        if (canonical !== location.pathname) {
          location.replace(canonical + location.search + location.hash);
        }
      })();
    </script>
`;

const shouldIncludeInSitemap = (route: RouteMeta): boolean => {
  const robots =
    route.robots ?? (route.noindex ? 'noindex, nofollow' : 'index, follow');
  if (robots.startsWith('noindex')) return false;
  if (dailyChangelogPattern.test(route.path)) return false;
  return true;
};

export const docSeoPlugin = (): Plugin => {
  const state = { root: process.cwd(), outDir: 'build/client' };
  return {
    name: 'doc-seo',
    apply: 'build',
    configResolved(config) {
      state.root = config.root;
      state.outDir = config.build.outDir;
    },
    closeBundle() {
      const output = join(state.root, state.outDir);
      const templateFile = join(output, 'index.html');
      const docRoot = join(state.root, 'public', 'doc');
      if (!existsSync(templateFile)) return;
      const template = readFileSync(templateFile, 'utf8');
      const courseCodes = loadCourseCodes(state.root);

      const routes: RouteMeta[] = walkMarkdown(docRoot).map((file) => {
        const relFile = relative(docRoot, file).replace(/\\/g, '/');
        const path = routeFromFile(docRoot, file);
        const { frontmatter, body } = parseFrontmatter(
          readFileSync(file, 'utf8'),
        );
        const sectionTitle = NAV_SECTIONS.find(
          (section) => section.path === path,
        )?.label;
        const fallbackTitle =
          path === '/' ? null : (sectionTitle ?? titleFromPath(relFile));
        const title =
          frontmatter.title === undefined ? fallbackTitle : frontmatter.title;
        const isCourse = path.startsWith('/course/');
        const codes = isCourse ? courseCodes.get(path) : undefined;
        const isPrivate = isNoindexPath(path);
        const isPlaceholder = Boolean(frontmatter.placeholder);
        const robots = isPrivate
          ? 'noindex, nofollow'
          : isPlaceholder
            ? 'noindex, follow'
            : 'index, follow';
        const description =
          frontmatter.description ??
          (isPlaceholder
            ? defaultDescription(title)
            : extractMarkdownSummary(body, title, { isCourse, codes }));
        const noscriptHtml =
          !isPrivate && !isPlaceholder
            ? buildNoscriptHtml(title ?? SITE_TITLE, body, relFile)
            : undefined;

        return {
          path,
          title,
          description,
          updated: frontmatter.updated,
          noindex: isPrivate || isPlaceholder,
          robots,
          ogType: path === '/' ? 'website' : 'article',
          codes,
          keywords: frontmatter.keywords,
          noscriptHtml,
        };
      });

      const appRoutes: RouteMeta[] = [
        {
          path: '/map',
          title: '校园地图',
          description:
            '重庆大学各校区教学楼、宿舍、食堂、快递点与公共设施地图。',
          ogType: 'website',
        },
        {
          path: '/academic/graduation',
          title: '毕业去向',
          description:
            '查询重庆大学历届毕业生按院系、学历、届次和去向类别汇总的毕业去向。',
          ogType: 'website',
        },
        ...FORM_SLUGS.map((slug) => ({
          path: `/form/${slug}`,
          title: FORM_META[slug].title,
          description: FORM_META[slug].description,
          noindex: true,
          robots: 'noindex, nofollow',
          ogType: 'website' as const,
        })),
        {
          path: '/admin',
          title: '维护台',
          description: 'CQU-openlib 维护台。',
          noindex: true,
          robots: 'noindex, nofollow',
          ogType: 'website',
        },
        {
          path: '/admin/emails',
          title: '邮件往来',
          description: 'CQU-openlib 邮件维护台。',
          noindex: true,
          robots: 'noindex, nofollow',
          ogType: 'website',
        },
        {
          path: '/admin/file-failures',
          title: '直链监控',
          description: 'CQU-openlib 直链监控。',
          noindex: true,
          robots: 'noindex, nofollow',
          ogType: 'website',
        },
      ];

      [...routes, ...appRoutes].forEach((meta) => {
        writeRoute(output, renderRouteHtml(template, meta), meta.path);
      });

      const sitemapRoutes = [...routes, ...appRoutes]
        .filter(shouldIncludeInSitemap)
        .sort((a, b) => a.path.localeCompare(b.path));
      const sitemap = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...sitemapRoutes.map(
          (route) =>
            `  <url><loc>${escapeHtml(canonicalUrl(route.path))}</loc>${
              route.updated
                ? `<lastmod>${escapeHtml(route.updated)}</lastmod>`
                : ''
            }</url>`,
        ),
        '</urlset>',
        '',
      ].join('\n');
      writeFileSync(join(output, 'sitemap.xml'), sitemap, 'utf8');
      writeFileSync(
        join(output, 'robots.txt'),
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /admin',
          'Disallow: /42',
          'Disallow: /form/',
          'Disallow: /doc/',
          'Disallow: /search/',
          `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
          '',
        ].join('\n'),
        'utf8',
      );

      const notFound = renderRouteHtml(template, {
        path: '/404',
        title: '未找到页面',
        description: '没有找到对应的 CQU-openlib 页面。',
        noindex: true,
        robots: 'noindex, nofollow',
        ogType: 'website',
      }).replace('</head>', () => `${malformedPathRecovery}  </head>`);
      writeFileSync(join(output, '404.html'), notFound, 'utf8');
    },
  };
};
