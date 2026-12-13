import { useRouterState } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo } from 'react';
import CourseSidebar from '~/components/CourseSidebar';
import MobileNavDrawer from '~/components/MobileNavDrawer';
import NavLoadError from '~/components/NavLoadError';
import SearchDialog from '~/components/SearchDialog';
import Sidebar from '~/components/Sidebar';
import SiteHeader from '~/components/SiteHeader';
import Toc, { type TocItem } from '~/components/Toc';
import { DocSkeleton, NavSkeleton } from '~/components/ui/skeleton';
import { useDeferredFlag } from '~/hooks/useDeferredFlag';
import { cn } from '~/lib/cn';
import { sectionForPath } from '~/lib/nav';
import { cleanPath, decodePathname } from '~/lib/paths';
import { resolveShellReveal } from '~/lib/shellReveal';
import { useNavIndex } from '~/queries/nav';
import { useUiStore } from '~/stores/uiStore';

type Props = {
  children: ReactNode;
  toc?: TocItem[];
  /** True while the page's primary content (title + body + toc) is still loading. */
  contentPending?: boolean;
  /** Desktop left column slot (e.g. form back). */
  leftRail?: ReactNode;
  /** Keep site chrome while allowing an app-like page to own the full body. */
  fullBleed?: boolean;
};

const DocsShell = ({
  children,
  toc = [],
  contentPending = false,
  leftRail,
  fullBleed = false,
}: Props) => {
  const pathname = useRouterState({
    select: (s) => cleanPath(decodePathname(s.location.pathname)),
  });
  const { data: index, error, isPending, isError, refetch } = useNavIndex();
  const navPending = isPending && !index;
  const navReady = Boolean(index);
  const errorMessage =
    isError && !index
      ? error instanceof Error
        ? error.message
        : '目录加载失败'
      : null;
  const {
    searchOpen,
    openSearch,
    closeSearch,
    sidebarOpen,
    closeSidebar,
    revealedSectionRef,
  } = useUiStore();

  const section = useMemo(() => sectionForPath(pathname), [pathname]);
  const sectionData = index?.sections.find((s) => s.id === section?.id);
  const isCourse = section?.id === 'course';
  const showLeftRail = Boolean(leftRail);
  const wantsSidebar = !fullBleed && !showLeftRail && Boolean(section);
  const hasSidebar = Boolean(
    section && sectionData && sectionData.tree.length > 0,
  );

  const reveal = resolveShellReveal({
    wantsSidebar,
    sectionId: wantsSidebar ? (section?.id ?? null) : null,
    navPending: wantsSidebar && navPending,
    navReady,
    contentPending,
    revealedSectionId: fullBleed ? null : revealedSectionRef.current,
  });

  useEffect(() => {
    revealedSectionRef.current = fullBleed
      ? null
      : reveal.nextRevealedSectionId;
  });

  const showStageSkeleton = useDeferredFlag(reveal.stagePending);
  const hasToc = toc.length > 0;
  const showRightToc = reveal.showContent && hasToc;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSearch]);

  useEffect(() => {
    closeSidebar();
  }, [pathname, closeSidebar]);

  const sidebarBody = (() => {
    if (!wantsSidebar) return null;
    if (!reveal.showSidebar) {
      return showStageSkeleton ? <NavSkeleton course={isCourse} /> : null;
    }
    if (errorMessage) {
      return (
        <NavLoadError message={errorMessage} onRetry={() => void refetch()} />
      );
    }
    if (hasSidebar && isCourse && sectionData) {
      return <CourseSidebar tree={sectionData.tree} currentPath={pathname} />;
    }
    if (hasSidebar && section && sectionData) {
      return (
        <Sidebar
          title={section.label}
          sectionPath={section.path}
          tree={sectionData.tree}
          currentPath={pathname}
        />
      );
    }
    return null;
  })();

  const showLeftColumn = showLeftRail || sidebarBody !== null;

  const mainBody = (() => {
    if (fullBleed || reveal.showContent) return children;
    return showStageSkeleton ? (
      <DocSkeleton />
    ) : (
      <div className="min-h-[12rem]" aria-busy aria-label="文档加载中" />
    );
  })();

  return (
    <div className="min-h-dvh bg-paper text-ink font-sans antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-popover focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-paper focus:shadow-lg"
      >
        跳到正文
      </a>
      <SiteHeader currentPath={pathname} />

      {/*
        Fixed 3-column shell: sidebar | main | toc.
        column-gap keeps main ↔ nav / 本页 gutters equal.
      */}
      <div
        className={cn(
          'mx-auto grid w-full grid-cols-1',
          fullBleed
            ? 'max-w-none'
            : 'max-w-[96rem] gap-x-shell px-3 md:px-5 lg:grid-cols-docs xl:grid-cols-docs-toc',
        )}
      >
        {fullBleed ? null : (
          <aside
            className={cn(
              // Desktop: top pad matches main (2× the old py-2); mobile drawer untouched.
              'hidden lg:sticky lg:top-header lg:block lg:h-under-header lg:pt-4 lg:pb-2',
              isCourse &&
                reveal.showSidebar &&
                hasSidebar &&
                !navPending &&
                !errorMessage
                ? 'lg:flex lg:flex-col lg:overflow-hidden'
                : showLeftRail
                  ? 'lg:flex lg:flex-col lg:items-start lg:justify-start'
                  : 'lg:overflow-y-auto',
              showLeftColumn
                ? undefined
                : 'lg:invisible lg:pointer-events-none',
            )}
          >
            {showLeftRail ? leftRail : sidebarBody}
          </aside>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'min-w-0 outline-none',
            fullBleed ? 'p-0' : 'py-3 lg:pt-4',
          )}
        >
          {mainBody}
        </main>

        {fullBleed ? null : (
          <aside
            className={cn(
              'sticky top-header-toc hidden h-under-header-toc overflow-y-auto pt-4 pb-2 xl:block',
              showRightToc ? undefined : 'xl:invisible xl:pointer-events-none',
            )}
          >
            {showRightToc ? <Toc items={toc} /> : null}
          </aside>
        )}
      </div>

      <MobileNavDrawer
        open={sidebarOpen}
        onClose={closeSidebar}
        pathname={pathname}
        index={index ?? null}
        navLoading={navPending}
        navError={errorMessage}
        onRetryNav={() => void refetch()}
      />

      <SearchDialog open={searchOpen} onClose={closeSearch} />
    </div>
  );
};
export default DocsShell;
