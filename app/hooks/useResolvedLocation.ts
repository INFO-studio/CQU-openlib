import { useRouterState } from '@tanstack/react-router';
import { cleanPath, decodePathname } from '~/lib/paths';

type RouterLocationLike = {
  pathname: string;
  hash: string;
};

type RouterLocationState = {
  location: RouterLocationLike;
  resolvedLocation?: RouterLocationLike;
};

/**
 * Prefer the committed `resolvedLocation` over the in-flight `location`.
 *
 * TanStack Router updates `state.location` immediately when navigation begins,
 * before lazy route chunks and `commitMatches` finish. Reading `location` in
 * mounted shells/pages causes a torn frame where the new pathname pairs with
 * the previous page's settled content state.
 */
export const selectResolvedLocation = <T extends RouterLocationLike>(state: {
  location: T;
  resolvedLocation?: T;
}): T => state.resolvedLocation ?? state.location;

export const selectResolvedPathname = (state: RouterLocationState): string =>
  cleanPath(decodePathname(selectResolvedLocation(state).pathname));

export const useResolvedLocation = () =>
  useRouterState({ select: selectResolvedLocation });

export const useResolvedPathname = (): string =>
  useRouterState({ select: selectResolvedPathname });
