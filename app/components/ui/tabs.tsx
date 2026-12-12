import type { KeyboardEvent, ReactNode } from 'react';
import { useId, useRef, useState } from 'react';
import { cn } from '~/lib/cn';

export type TabsItem = {
  title: ReactNode;
  children: ReactNode;
  key?: string;
};

type Props = {
  items: TabsItem[];
  className?: string;
  /** Fires on every tab press, including a press on the active tab. */
  onSelect?: (index: number) => void;
};

export const Tabs = ({ items, className, onSelect }: Props) => {
  const baseId = useId();
  const [active, setActive] = useState(0);
  /** 0 until the reader switches, so panels do not animate on page load. */
  const [direction, setDirection] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  if (!items.length) return null;

  const safeActive = Math.min(active, items.length - 1);

  const select = (next: number) => {
    setDirection(next === safeActive ? 0 : next > safeActive ? 1 : -1);
    setActive(next);
    onSelect?.(next);
  };

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    i: number,
  ) => {
    const last = items.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? i === last
          ? 0
          : i + 1
        : event.key === 'ArrowLeft'
          ? i === 0
            ? last
            : i - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    select(next);
    tabRefs.current[next]?.focus();
  };

  const enterAnimation =
    direction === 0
      ? undefined
      : direction > 0
        ? 'animate-tab-in-right'
        : 'animate-tab-in-left';

  return (
    <div className={cn('cquol-tabs my-[0.65rem]', className)}>
      <div
        className="cquol-tabs__list mb-2 flex flex-wrap gap-[0.15rem] border-b border-line"
        role="tablist"
      >
        {items.map((item, i) => {
          const tabId = `${baseId}-tab-${i}`;
          const panelId = `${baseId}-panel-${i}`;
          const selected = safeActive === i;
          return (
            <button
              key={item.key ?? `tab-${i}`}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              tabIndex={selected ? 0 : -1}
              aria-selected={selected}
              aria-controls={panelId}
              className={cn(
                'cquol-tabs__tab -mb-px border-b-2 border-transparent bg-transparent px-[0.55rem] py-[0.35rem] text-sm text-muted',
                selected && 'border-b-primary font-semibold text-ink',
              )}
              onClick={() => select(i)}
              onKeyDown={(event) => handleKeyDown(event, i)}
            >
              {item.title}
            </button>
          );
        })}
      </div>
      {items.map((item, i) => {
        const tabId = `${baseId}-tab-${i}`;
        const panelId = `${baseId}-panel-${i}`;
        const selected = safeActive === i;
        return (
          <div
            key={`panel-${item.key ?? i}`}
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId}
            hidden={!selected}
            className={cn(
              'cquol-tabs__panel motion-reduce:animate-none',
              selected && enterAnimation,
            )}
          >
            {item.children}
          </div>
        );
      })}
    </div>
  );
};
