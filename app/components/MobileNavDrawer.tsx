import { X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import CourseSidebar from '~/components/CourseSidebar';
import DocLink from '~/components/DocLink';
import NavLoadError from '~/components/NavLoadError';
import Sidebar from '~/components/Sidebar';
import { NavSkeleton } from '~/components/ui/skeleton';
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

const HScrollTabs = ({
  value,
  onChange,
  onNavigate,
}: {
  value: string;
  onChange: (id: string) => void;
  onNavigate: () => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setCanLeft(el.scrollLeft > 2);
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, [value]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>('[data-active="true"]');
    active?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [value]);

  return (
    <div className="relative isolate border-b border-line">
      <nav
        ref={ref}
        aria-label="站点大类"
        className="flex gap-0 overflow-x-auto px-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {SITE_NAV_ITEMS.map((section) => {
          const active = section.id === value;
          const className = cn(
            'relative shrink-0 px-3 py-2.5 text-[0.8125rem] no-underline transition-colors',
            active ? 'font-medium text-ink' : 'text-muted hover:text-ink',
          );
          if (section.kind === 'app') {
            return (
              <DocLink
                key={section.id}
                path={section.path}
                onNavigate={onNavigate}
                aria-current={active ? 'page' : undefined}
                data-active={active ? 'true' : undefined}
                className={className}
              >
                {section.label}
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full',
                    active ? 'bg-primary' : 'bg-transparent',
                  )}
                />
              </DocLink>
            );
          }
          return (
            <button
              key={section.id}
              type="button"
              aria-pressed={active}
              data-active={active || undefined}
              onClick={() => onChange(section.id)}
              className={className}
            >
              {section.label}
              <span
                aria-hidden
                className={cn(
                  'pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full',
                  active ? 'bg-primary' : 'bg-transparent',
                )}
              />
            </button>
          );
        })}
      </nav>
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-panel to-transparent transition-opacity',
          canLeft ? 'opacity-100' : 'opacity-0',
        )}
      />
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-panel to-transparent transition-opacity',
          canRight ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  );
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
        role="dialog"
        aria-modal="true"
        aria-label="站点目录"
        className={cn(
          'absolute inset-0 flex flex-col bg-panel/95 backdrop-blur-2xl transition-opacity duration-200',
          open ? 'opacity-100' : 'opacity-0',
        )}
      >
        <header className="flex h-header shrink-0 items-center justify-between gap-3 border-b border-line px-4">
          <h2 className="text-base font-semibold tracking-tight text-ink">
            目录
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-icon hover:bg-mist hover:text-icon-strong"
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </header>

        <div className="shrink-0">
          <HScrollTabs
            value={activeNavId}
            onChange={(id) => {
              setBrowseId(id);
              setActiveNavId(id);
            }}
            onNavigate={onClose}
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
