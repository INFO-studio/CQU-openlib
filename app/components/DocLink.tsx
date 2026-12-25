import { useNavigate } from '@tanstack/react-router';
import type { MouseEvent, ReactNode } from 'react';
import { match } from 'ts-pattern';
import { cleanPath, toNavTarget } from '~/lib/paths';

type Props = {
  path: string;
  className?: string;
  children: ReactNode;
  onNavigate?: () => void;
  /** Default false so browser back/forward works. */
  replace?: boolean;
  /** Marks the current page for scroll-into-view helpers. */
  'data-active'?: 'true';
  'aria-current'?: 'page';
  id?: string;
  tabIndex?: number;
};

/** Soft navigation: client route change + content reload (no full page refresh). */
const DocLink = ({
  path,
  className,
  children,
  onNavigate,
  replace = false,
  'data-active': dataActive,
  'aria-current': ariaCurrent,
  id,
  tabIndex,
}: Props) => {
  const navigate = useNavigate();
  const href = cleanPath(path);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    e.preventDefault();
    const navigation = match(toNavTarget(href))
      .with({ to: '/' }, (target) =>
        navigate({ to: '/', hash: target.hash, replace }),
      )
      .with({ to: '/map' }, (target) =>
        navigate({
          to: '/map',
          search: target.search,
          hash: target.hash,
          replace,
        }),
      )
      .with({ to: '/academic/graduation' }, (target) =>
        navigate({
          to: '/academic/graduation',
          search: target.search,
          hash: target.hash,
          replace,
        }),
      )
      .otherwise((target) =>
        navigate({
          to: '/$',
          params: target.params,
          hash: target.hash,
          replace,
        }),
      );
    void navigation.finally(() => {
      onNavigate?.();
    });
  };

  return (
    <a
      href={href}
      className={className}
      onClick={onClick}
      data-active={dataActive}
      aria-current={ariaCurrent}
      id={id}
      tabIndex={tabIndex}
    >
      {children}
    </a>
  );
};
export default DocLink;
