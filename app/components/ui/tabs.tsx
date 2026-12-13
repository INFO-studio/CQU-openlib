import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { match } from 'ts-pattern';
import { cn } from '~/lib/cn';

export type TabsItem = {
  title: ReactNode;
  children?: ReactNode;
  key?: string;
  /** Custom element (e.g. a router link) to render as the tab trigger. */
  render?: ReactElement;
};

type Props = {
  items: TabsItem[];
  /** Controlled active tab index. Omit for uncontrolled mode. */
  value?: number;
  ariaLabel?: string;
  className?: string;
  barClassName?: string;
  listClassName?: string;
  /** Fires on every tab press, including a press on the active tab. */
  onSelect?: (index: number) => void;
};

export type ScrollEdges = {
  canLeft: boolean;
  canRight: boolean;
  hasOverflow: boolean;
};

const EDGE_EPSILON_PX = 2;
const MASK_CLEAR_PX = '26px';
const MASK_FADE_END_PX = '52px';
const MASK_TRANSITION =
  '--tabs-mask-l-clear 240ms cubic-bezier(0.22, 1, 0.36, 1), --tabs-mask-l-fade 240ms cubic-bezier(0.22, 1, 0.36, 1), --tabs-mask-r-clear 240ms cubic-bezier(0.22, 1, 0.36, 1), --tabs-mask-r-fade 240ms cubic-bezier(0.22, 1, 0.36, 1)';
const TABS_MASK_IMAGE =
  'linear-gradient(to right, transparent 0px, transparent var(--tabs-mask-l-clear, 0px), #000 var(--tabs-mask-l-fade, 0px), #000 calc(100% - var(--tabs-mask-r-fade, 0px)), transparent calc(100% - var(--tabs-mask-r-clear, 0px)), transparent 100%)';
const COMFORT_PEEK_MAX_PX = 64;
const LINE_WHEEL_STEP_PX = 28;
const PANEL_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const PANEL_DURATION_MS = 240;

export const resolveScrollEdges = ({
  scrollLeft,
  clientWidth,
  scrollWidth,
}: {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}): ScrollEdges => ({
  canLeft: scrollLeft > EDGE_EPSILON_PX,
  canRight: scrollLeft + clientWidth < scrollWidth - EDGE_EPSILON_PX,
  hasOverflow: scrollWidth - clientWidth > EDGE_EPSILON_PX,
});

export const resolveScrollMaskVars = (
  edges: Pick<ScrollEdges, 'canLeft' | 'canRight'>,
): Record<string, string> => ({
  '--tabs-mask-l-clear': edges.canLeft ? MASK_CLEAR_PX : '0px',
  '--tabs-mask-l-fade': edges.canLeft ? MASK_FADE_END_PX : '0px',
  '--tabs-mask-r-clear': edges.canRight ? MASK_CLEAR_PX : '0px',
  '--tabs-mask-r-fade': edges.canRight ? MASK_FADE_END_PX : '0px',
});

export const computeComfortScrollLeft = ({
  tabLeft,
  tabWidth,
  scrollLeft,
  clientWidth,
  scrollWidth,
  isFirst,
  isLast,
}: {
  tabLeft: number;
  tabWidth: number;
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
  isFirst: boolean;
  isLast: boolean;
}): number | null => {
  const maxScroll = scrollWidth - clientWidth;
  if (maxScroll <= 1 || clientWidth <= 0) return null;
  if (isFirst) return scrollLeft > EDGE_EPSILON_PX ? 0 : null;
  if (
    isLast &&
    tabLeft + tabWidth > scrollLeft + clientWidth - EDGE_EPSILON_PX
  ) {
    return maxScroll;
  }

  const peek = Math.min(COMFORT_PEEK_MAX_PX, Math.round(clientWidth * 0.24));
  const tabRight = tabLeft + tabWidth;
  const comfortStart = scrollLeft + peek;
  const comfortEnd = scrollLeft + clientWidth - peek;

  if (tabWidth >= clientWidth - peek * 2) {
    const centered = tabLeft - (clientWidth - tabWidth) / 2;
    const clamped = Math.max(0, Math.min(maxScroll, Math.round(centered)));
    return Math.abs(clamped - scrollLeft) > 1 ? clamped : null;
  }
  if (tabLeft < comfortStart) {
    const target = Math.max(0, Math.round(tabLeft - peek));
    return Math.abs(target - scrollLeft) > 1 ? target : null;
  }
  if (tabRight > comfortEnd) {
    const target = Math.min(
      maxScroll,
      Math.round(tabRight - clientWidth + peek),
    );
    return Math.abs(target - scrollLeft) > 1 ? target : null;
  }
  return null;
};

export const wheelToHorizontalDelta = ({
  deltaX,
  deltaY,
  deltaMode,
  scrollLeft,
  clientWidth,
  scrollWidth,
}: {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}): number | null => {
  const maxScroll = scrollWidth - clientWidth;
  if (maxScroll <= 1) return null;
  if (Math.abs(deltaY) <= Math.abs(deltaX) || deltaY === 0) return null;

  const pixelDelta = match(deltaMode)
    .with(1, () => deltaY * LINE_WHEEL_STEP_PX)
    .with(2, () => deltaY * clientWidth)
    .otherwise(() => deltaY);

  const canScrollFurther =
    (pixelDelta > 0 && scrollLeft < maxScroll - 1) ||
    (pixelDelta < 0 && scrollLeft > 1);

  return canScrollFurther ? pixelDelta : null;
};

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export const Tabs = ({
  items,
  value,
  ariaLabel,
  className,
  barClassName,
  listClassName,
  onSelect,
}: Props) => {
  const [uncontrolledActive, setUncontrolledActive] = useState(0);
  const [edges, setEdges] = useState<ScrollEdges>({
    canLeft: false,
    canRight: false,
    hasOverflow: false,
  });
  const [maskReady, setMaskReady] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLElement | null>>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pendingHeightRef = useRef<number | null>(null);
  const heightAnimRef = useRef<Animation | null>(null);

  const active = value ?? uncontrolledActive;
  const safeActive = items.length > 0 ? Math.min(active, items.length - 1) : 0;
  const hasPanels = items.some((item) => item.children !== undefined);
  const itemsSignature = items
    .map((item, i) => item.key ?? String(i))
    .join('\0');

  const syncEdges = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    const next = resolveScrollEdges({
      scrollLeft: el.scrollLeft,
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    });
    setEdges((prev) =>
      prev.canLeft === next.canLeft &&
      prev.canRight === next.canRight &&
      prev.hasOverflow === next.hasOverflow
        ? prev
        : next,
    );
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    syncEdges();
    const readyFrame = window.requestAnimationFrame(() => setMaskReady(true));

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const delta = wheelToHorizontalDelta({
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
        scrollLeft: el.scrollLeft,
        clientWidth: el.clientWidth,
        scrollWidth: el.scrollWidth,
      });
      if (delta === null) return;
      event.preventDefault();
      el.scrollLeft += delta;
    };

    el.addEventListener('scroll', syncEdges, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    const ro = new ResizeObserver(syncEdges);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(readyFrame);
      el.removeEventListener('scroll', syncEdges);
      el.removeEventListener('wheel', onWheel);
      ro.disconnect();
    };
  }, [syncEdges, itemsSignature]);

  useEffect(
    () => () => {
      heightAnimRef.current?.cancel();
    },
    [],
  );

  const revealTab = useCallback(
    (index: number) => {
      const list = listRef.current;
      const tab = tabRefs.current[index];
      if (!list || !tab) return;
      const target = computeComfortScrollLeft({
        tabLeft: tab.offsetLeft,
        tabWidth: tab.offsetWidth,
        scrollLeft: list.scrollLeft,
        clientWidth: list.clientWidth,
        scrollWidth: list.scrollWidth,
        isFirst: index === 0,
        isLast: index === items.length - 1,
      });
      if (target === null) return;
      list.scrollTo({
        left: target,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    },
    [items.length],
  );

  useEffect(() => {
    revealTab(safeActive);
  }, [safeActive, revealTab]);

  useIsomorphicLayoutEffect(() => {
    const fromHeight = pendingHeightRef.current;
    pendingHeightRef.current = null;
    const stage = stageRef.current;
    if (
      fromHeight === null ||
      !stage ||
      prefersReducedMotion() ||
      typeof stage.animate !== 'function'
    ) {
      return;
    }

    const toHeight = stage.getBoundingClientRect().height;
    if (Math.abs(fromHeight - toHeight) <= 1) return;

    heightAnimRef.current?.cancel();
    stage.style.overflow = 'hidden';
    const anim = stage.animate(
      [{ height: `${fromHeight}px` }, { height: `${toHeight}px` }],
      {
        duration: PANEL_DURATION_MS,
        easing: PANEL_EASING,
      },
    );
    heightAnimRef.current = anim;

    const cleanup = () => {
      if (heightAnimRef.current === anim) {
        stage.style.overflow = '';
        heightAnimRef.current = null;
      }
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
  }, [safeActive]);

  if (!items.length) return null;

  const handleValueChange = (nextValue: unknown) => {
    if (typeof nextValue !== 'number') return;
    if (nextValue !== safeActive && stageRef.current) {
      pendingHeightRef.current =
        stageRef.current.getBoundingClientRect().height;
    }
    if (value === undefined) {
      setUncontrolledActive(nextValue);
    }
    revealTab(nextValue);
    onSelect?.(nextValue);
  };

  const scrollByStep = (direction: -1 | 1) => {
    const el = listRef.current;
    if (!el) return;
    const step = Math.max(140, Math.round(el.clientWidth * 0.72)) * direction;
    el.scrollBy({
      left: step,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  const maskStyle: CSSProperties | undefined = edges.hasOverflow
    ? ({
        ...resolveScrollMaskVars(edges),
        WebkitMaskImage: TABS_MASK_IMAGE,
        maskImage: TABS_MASK_IMAGE,
        transition:
          maskReady && !prefersReducedMotion() ? MASK_TRANSITION : 'none',
      } as CSSProperties)
    : undefined;

  const navTransitionClass = maskReady
    ? 'transition-[opacity,transform,background-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none'
    : 'transition-none';

  return (
    <BaseTabs.Root
      value={safeActive}
      onValueChange={handleValueChange}
      className={cn('cquol-tabs my-[0.65rem] min-w-0', className)}
    >
      <div className={cn('cquol-tabs__bar relative mb-2.5', barClassName)}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-line"
        />
        <BaseTabs.List
          ref={listRef}
          aria-label={ariaLabel}
          activateOnFocus
          loopFocus
          style={maskStyle}
          className={cn(
            'cquol-tabs__list relative flex flex-nowrap items-center gap-0.5 overflow-x-auto overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            listClassName,
          )}
        >
          {items.map((item, i) => (
            <BaseTabs.Tab
              key={item.key ?? `tab-${i}`}
              value={i}
              render={item.render}
              nativeButton={!item.render}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              onClick={() => {
                if (i === safeActive) {
                  revealTab(i);
                  onSelect?.(i);
                }
              }}
              className={cn(
                'cquol-tabs__tab group/tab relative inline-flex min-w-[2.25rem] shrink-0 select-none items-center justify-center whitespace-nowrap rounded-t-md px-3 py-2 text-sm leading-5 font-medium text-muted no-underline',
                'transition-colors duration-150 hover:text-ink aria-selected:text-ink',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
                '[&_svg]:transition-colors [&_svg]:duration-150 hover:[&_svg]:text-icon-strong aria-selected:[&_svg]:text-primary',
              )}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0.5 inset-y-1 rounded-[0.3rem] bg-transparent transition-colors duration-150 group-hover/tab:bg-mist group-aria-selected/tab:group-hover/tab:bg-primary-faint"
              />
              <span className="relative z-[1] inline-flex items-center transition-transform duration-100 ease-out group-active/tab:scale-[0.97] motion-reduce:transition-none">
                {item.title}
              </span>
            </BaseTabs.Tab>
          ))}
          <BaseTabs.Indicator
            style={{
              transform: 'translate3d(var(--active-tab-left, 0px), 0, 0)',
              width: 'var(--active-tab-width, 0px)',
            }}
            className={cn(
              'cquol-tabs__indicator pointer-events-none absolute bottom-0 left-0 z-10 h-[2px] rounded-full bg-primary',
              'transition-[transform,width] duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
              'data-[activation-direction=none]:transition-none motion-reduce:transition-none',
            )}
          />
        </BaseTabs.List>

        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollByStep(-1)}
          className={cn(
            'cquol-tabs__nav absolute inset-y-1 left-0 z-20 inline-flex w-6 items-center justify-center rounded-[0.3rem] text-icon',
            navTransitionClass,
            'hover:bg-mist hover:text-icon-strong active:scale-90',
            edges.canLeft
              ? 'pointer-events-auto translate-x-0 scale-100 opacity-100'
              : 'pointer-events-none -translate-x-1.5 scale-90 opacity-0',
          )}
        >
          <ChevronLeft size={15} strokeWidth={2} />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => scrollByStep(1)}
          className={cn(
            'cquol-tabs__nav absolute inset-y-1 right-0 z-20 inline-flex w-6 items-center justify-center rounded-[0.3rem] text-icon',
            navTransitionClass,
            'hover:bg-mist hover:text-icon-strong active:scale-90',
            edges.canRight
              ? 'pointer-events-auto translate-x-0 scale-100 opacity-100'
              : 'pointer-events-none translate-x-1.5 scale-90 opacity-0',
          )}
        >
          <ChevronRight size={15} strokeWidth={2} />
        </button>
      </div>

      {hasPanels ? (
        <div
          ref={stageRef}
          className="cquol-tabs__panels relative flow-root min-w-0"
        >
          {items.map((item, i) => (
            <BaseTabs.Panel
              key={`panel-${item.key ?? i}`}
              value={i}
              keepMounted
              className={cn(
                'cquol-tabs__panel min-w-0 translate-x-0 opacity-100 outline-none [&:not([hidden])]:flow-root [&>:first-child]:mt-0 [&>:last-child]:mb-0',
                'focus-visible:rounded-md focus-visible:ring-2 focus-visible:ring-primary',
                'transition-[opacity,transform] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                'data-[starting-style]:opacity-0',
                'data-[starting-style]:data-[activation-direction=right]:translate-x-2',
                'data-[starting-style]:data-[activation-direction=left]:-translate-x-2',
                'data-[ending-style]:pointer-events-none data-[ending-style]:absolute data-[ending-style]:inset-x-0 data-[ending-style]:top-0',
                'data-[ending-style]:opacity-0 data-[ending-style]:duration-[140ms] data-[ending-style]:ease-[cubic-bezier(0.4,0,1,1)]',
                'data-[ending-style]:data-[activation-direction=right]:-translate-x-1.5',
                'data-[ending-style]:data-[activation-direction=left]:translate-x-1.5',
              )}
            >
              {item.children}
            </BaseTabs.Panel>
          ))}
        </div>
      ) : null}
    </BaseTabs.Root>
  );
};
