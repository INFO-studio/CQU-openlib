import { useNavigate } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { type MouseEvent, useEffect, useMemo, useState } from 'react';
import CourseSidebar from '~/components/CourseSidebar';
import DocLink from '~/components/DocLink';
import NavLoadError from '~/components/NavLoadError';
import Sidebar from '~/components/Sidebar';
import { NavSkeleton } from '~/components/ui/skeleton';
import { Tabs, type TabsItem } from '~/components/ui/tabs';
import { useDeferredFlag } from '~/hooks/useDeferredFlag';
import { cn } from '~/lib/cn';
import {
  type DocNavIndex,
  NAV_SECTIONS,
  NAV_SECTIONS_VISIBLE,
  SITE_NAV_ITEMS,
  sectionForPath,
} from '~/lib/nav';
import { colors } from '~/theme/colors';

type Props = {
  open: boolean;
  onClose: () => void;
  pathname: string;
  index: DocNavIndex | null;
  navLoading?: boolean;
  navError?: string | null;
  onRetryNav?: () => void;
};

const MobileNavDrawer = ({
  open,
  onClose,
  pathname,
  index,
  navLoading = false,
  navError = null,
  onRetryNav,
}: Props) => {
  const navigate = useNavigate();
  const routeSection = useMemo(() => sectionForPath(pathname), [pathname]);
  const defaultBrowseId = NAV_SECTIONS_VISIBLE[0]!.id;
  const [browseId, setBrowseId] = useState(() =>
    routeSection && !routeSection.hiddenInNav
      ? routeSection.id
      : defaultBrowseId,
  );
  const [activeNavId, setActiveNavId] = useState(() =>
    pathname === '/map'
      ? 'map'
      : routeSection && !routeSection.hiddenInNav
        ? routeSection.id
        : defaultBrowseId,
  );

  useEffect(() => {
    if (!open) return;
    const nextBrowseId =
      routeSection && !routeSection.hiddenInNav
        ? routeSection.id
        : defaultBrowseId;
    setBrowseId(nextBrowseId);
    setActiveNavId(pathname === '/map' ? 'map' : nextBrowseId);
  }, [open, pathname, routeSection, defaultBrowseId]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const navTabItems: TabsItem[] = useMemo(
    () =>
      SITE_NAV_ITEMS.map((section) => ({
        key: section.id,
        title: section.label,
        render:
          section.kind === 'app' ? (
            <a
              href={section.path}
              onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                if (
                  event.defaultPrevented ||
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                ) {
                  return;
                }
                event.preventDefault();
                onClose();
                void navigate({ to: '/map' });
              }}
            >
              {section.label}
            </a>
          ) : undefined,
      })),
    [navigate, onClose],
  );

  const activeTabIndex = Math.max(
    0,
    SITE_NAV_ITEMS.findIndex((section) => section.id === activeNavId),
  );

  const browseSection =
    NAV_SECTIONS.find((s) => s.id === browseId) ?? NAV_SECTIONS[0]!;
  const browseData = index?.sections.find((s) => s.id === browseSection.id);
  const isCourse = browseSection.id === 'course';
  const showNavSkeleton = useDeferredFlag(navLoading);

  return (
    <div
      className={cn(
        'fixed inset-0 z-modal lg:hidden',
        open ? 'pointer-events-auto' : 'pointer-events-none',
      )}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'absolute inset-0 bg-backdrop backdrop-blur-[3px] transition-[opacity,backdrop-filter] motion-reduce:transition-none',
          open
            ? 'opacity-100 duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
            : 'opacity-0 backdrop-blur-none duration-[200ms] ease-[cubic-bezier(0.4,0,1,1)]',
        )}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="站点目录"
        className={cn(
          'absolute inset-0 flex flex-col bg-panel/95 shadow-2xl backdrop-blur-2xl transition-transform motion-reduce:transition-none',
          open
            ? 'translate-x-0 duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
            : '-translate-x-full duration-[210ms] ease-[cubic-bezier(0.4,0,1,1)]',
        )}
      >
        <header className="flex h-header shrink-0 items-center justify-between gap-3 border-b border-line px-3 md:px-5">
          <h2 className="text-base font-semibold tracking-tight text-ink">
            目录
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 inline-flex h-8 w-8 items-center justify-center rounded text-icon transition-colors hover:bg-mist hover:text-icon-strong"
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </header>

        <div className="shrink-0">
          <Tabs
            items={navTabItems}
            value={activeTabIndex}
            ariaLabel="站点大类"
            className="my-0"
            barClassName="mb-0"
            listClassName="px-3 md:px-5"
            onSelect={(nextIndex) => {
              const section = SITE_NAV_ITEMS[nextIndex];
              if (!section || section.kind === 'app') return;
              setBrowseId(section.id);
              setActiveNavId(section.id);
            }}
          />
        </div>

        <div
          className={cn(
            'min-h-0 flex-1 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]',
            isCourse ? 'flex flex-col overflow-hidden' : 'overflow-y-auto',
          )}
        >
          {activeNavId === 'map' ? (
            <div className="py-8 text-center">
              <p className="m-0 text-sm font-medium text-ink">校园地图</p>
              <p className="mt-1 mb-0 text-xs text-muted">
                当前页面；可从上方切换到其他站点分类
              </p>
            </div>
          ) : navLoading ? (
            showNavSkeleton ? (
              <NavSkeleton course={isCourse} />
            ) : null
          ) : navError ? (
            <NavLoadError message={navError} onRetry={() => onRetryNav?.()} />
          ) : browseData && browseData.tree.length > 0 ? (
            isCourse ? (
              <CourseSidebar
                tree={browseData.tree}
                currentPath={pathname}
                onNavigate={onClose}
                fadeFrom={colors.panel}
              />
            ) : (
              <Sidebar
                title={browseSection.label}
                sectionPath={browseSection.path}
                tree={browseData.tree}
                currentPath={pathname}
                onNavigate={onClose}
              />
            )
          ) : (
            <div className="flex flex-col items-start gap-3 pt-2">
              <p className="text-sm text-muted">此分类暂无子目录</p>
              <DocLink
                path={browseSection.path}
                onNavigate={onClose}
                className="rounded-full bg-primary-soft px-3 py-1.5 text-sm font-medium text-ink no-underline"
              >
                打开「{browseSection.label}」
              </DocLink>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default MobileNavDrawer;
