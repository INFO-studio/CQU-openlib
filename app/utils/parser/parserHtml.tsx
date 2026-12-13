import parse from 'html-react-parser';
import { type ComponentType, lazy, type ReactNode, Suspense } from 'react';
import HomeBookmarks from '~/components/HomeBookmarks';
import type { Mn, MnHtml, MnRoot } from '~/types/mdast';

const resolvedComponents = new Map<string, ComponentType>();

const loadBusTimeTable = () =>
  import('~/components/doc/BusTimeTable').then((mod) => {
    resolvedComponents.set('BusTimeTable', mod.default);
    return mod;
  });

const LazyBusTimeTable = lazy(loadBusTimeTable);

type DocComponent = {
  render: () => ReactNode;
  fallback?: ReactNode;
  preload?: () => Promise<unknown>;
};

const DOC_COMPONENTS: Record<string, DocComponent> = {
  BusTimeTable: {
    fallback: (
      <div className="my-2 flex flex-col gap-4" aria-label="校车时刻表加载中">
        <div className="h-14 animate-pulse rounded-md bg-mist motion-reduce:animate-none" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="h-24 animate-pulse rounded-md bg-mist motion-reduce:animate-none" />
          <div className="h-24 animate-pulse rounded-md bg-mist motion-reduce:animate-none" />
        </div>
        <div className="h-48 animate-pulse rounded-md bg-mist motion-reduce:animate-none" />
      </div>
    ),
    preload: loadBusTimeTable,
    render: () => {
      const Ready = resolvedComponents.get('BusTimeTable');
      return Ready ? <Ready /> : <LazyBusTimeTable />;
    },
  },
  HomeBookmarks: { render: () => <HomeBookmarks /> },
};

const COMPONENT_TAG = /^<([A-Z][A-Za-z0-9]*)\s*\/>\s*$/;

const collectComponentNames = (node: Mn): string[] => {
  if (node.type === 'html') {
    const matched = node.value.trim().match(COMPONENT_TAG);
    return matched?.[1] ? [matched[1]] : [];
  }
  if (node.type === 'tabs' || node.type === 'collapseGroup') {
    return node.items.flatMap((item) =>
      item.children.flatMap(collectComponentNames),
    );
  }
  if ('children' in node && Array.isArray(node.children)) {
    return (node.children as Mn[]).flatMap(collectComponentNames);
  }
  return [];
};

/**
 * Preloads any lazy-loaded embedded document components referenced in `ast`
 * before the page reveals, so title, prose, embedded widgets, and TOC appear
 * together in a single frame without a secondary Suspense skeleton flash.
 */
export const preloadDocComponents = async (root: MnRoot): Promise<void> => {
  const names = new Set(collectComponentNames(root));
  const tasks = [...names]
    .map((name) => DOC_COMPONENTS[name]?.preload)
    .filter((preload): preload is () => Promise<unknown> => Boolean(preload));
  if (!tasks.length) return;
  await Promise.all(tasks.map((run) => run().catch(() => null)));
};

const parserHtml = (mn: MnHtml) => {
  const matched = mn.value.trim().match(COMPONENT_TAG);
  if (!matched) return <>{parse(mn.value)}</>;

  const component = DOC_COMPONENTS[matched[1]!];
  if (!component) return <>{parse(mn.value)}</>;
  return (
    <Suspense fallback={component.fallback ?? null}>
      {component.render()}
    </Suspense>
  );
};

export default parserHtml;
