export const SITE_TITLE = 'CQU-openlib';
export const SITE_ALT_NAME = '重庆大学资源共享计划';
export const SITE_ORIGIN = 'https://cqu-openlib.cn';
export const SITE_IMAGE = `${SITE_ORIGIN}/assets/logo/openlib-logo.png`;
export const SITE_LOCALE = 'zh_CN';
export const SITE_DESCRIPTION =
  '重庆大学资源共享计划 CQU-openlib，非官方、非营利的校园资源文档站。';

export const formatTitle = (title: string | null): string =>
  title === null ? SITE_TITLE : `${title} · ${SITE_TITLE}`;

export const defaultDescription = (title: string | null): string =>
  title === null
    ? SITE_DESCRIPTION
    : `${title}，重庆大学资源共享计划 CQU-openlib 校园资源文档。`;

const normalizeCanonicalPath = (pathname: string): string => {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withSlash.replace(/\/+$/, '') || '/';
};

export const canonicalUrl = (pathname: string): string =>
  new URL(normalizeCanonicalPath(pathname), SITE_ORIGIN).href;

const NOINDEX_PREFIXES = ['/admin', '/42', '/form'] as const;

export const isNoindexPath = (pathname: string): boolean => {
  const normalized = normalizeCanonicalPath(pathname);
  return NOINDEX_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`),
  );
};

export const truncateDescription = (text: string, maxLength = 155): string => {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLength) return compact;
  const slice = compact.slice(0, maxLength - 1);
  const boundary = Math.max(
    slice.lastIndexOf('。'),
    slice.lastIndexOf('；'),
    slice.lastIndexOf('，'),
    slice.lastIndexOf(' '),
  );
  const cut =
    boundary >= Math.floor(maxLength * 0.6) ? slice.slice(0, boundary) : slice;
  return `${cut.replace(/[，、；：,\s]+$/, '')}…`;
};

export const courseDescriptionPrefix = (
  title: string,
  codes?: readonly string[],
): string => {
  const sample = (codes ?? []).slice(0, 3);
  return sample.length
    ? `重庆大学「${title}」（${sample.join(' / ')}）课程资料`
    : `重庆大学「${title}」课程资料`;
};
