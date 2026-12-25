import { describe, expect, it } from 'vite-plus/test';
import {
  selectResolvedLocation,
  selectResolvedPathname,
} from '~/hooks/useResolvedLocation';
import { sectionForPath } from '~/lib/nav';
import { resolveShellReveal } from '~/lib/shellReveal';

describe('useResolvedLocation selectors', () => {
  it('prefers resolvedLocation while a navigation is still in flight', () => {
    const resolvedLocation = { pathname: '/academic/', hash: '' };
    const location = {
      pathname: '/course/%E5%BD%A2%E5%8A%BF%E4%B8%8E%E6%94%BF%E7%AD%96',
      hash: '#%E8%B5%84%E8%AE%AF',
    };

    expect(selectResolvedLocation({ location, resolvedLocation })).toBe(
      resolvedLocation,
    );
    expect(selectResolvedPathname({ location, resolvedLocation })).toBe(
      '/academic',
    );
  });

  it('falls back to location when resolvedLocation is not set yet', () => {
    const location = {
      pathname: '/course/%E5%BD%A2%E5%8A%BF%E4%B8%8E%E6%94%BF%E7%AD%96/',
      hash: '#%E8%B5%84%E8%AE%AF',
    };

    expect(selectResolvedLocation({ location })).toBe(location);
    expect(selectResolvedPathname({ location })).toBe('/course/形势与政策');
  });

  it('prevents premature course sidebar reveal and section ref poisoning during cross-section navigation', () => {
    // Frame 1: navigation from '/' to '/course/形势与政策' has started,
    // location is updated, but '/' is still mounted with contentPending=false.
    const pendingPath = selectResolvedPathname({
      location: {
        pathname: '/course/%E5%BD%A2%E5%8A%BF%E4%B8%8E%E6%94%BF%E7%AD%96',
        hash: '#%E8%B5%84%E8%AE%AF',
      },
      resolvedLocation: { pathname: '/', hash: '' },
    });
    const pendingSection = sectionForPath(pendingPath);
    const frame1 = resolveShellReveal({
      wantsSidebar: Boolean(pendingSection),
      sectionId: pendingSection?.id ?? null,
      navPending: false,
      navReady: true,
      contentPending: false,
      revealedSectionId: null,
    });
    expect(pendingSection).toBeUndefined();
    expect(frame1.nextRevealedSectionId).toBeNull();

    // Frame 2: route commits, resolvedLocation switches to '/course/形势与政策',
    // and the new doc starts loading (contentPending=true).
    const committedPath = selectResolvedPathname({
      location: {
        pathname: '/course/%E5%BD%A2%E5%8A%BF%E4%B8%8E%E6%94%BF%E7%AD%96',
        hash: '#%E8%B5%84%E8%AE%AF',
      },
      resolvedLocation: {
        pathname: '/course/%E5%BD%A2%E5%8A%BF%E4%B8%8E%E6%94%BF%E7%AD%96',
        hash: '#%E8%B5%84%E8%AE%AF',
      },
    });
    const committedSection = sectionForPath(committedPath);
    const frame2 = resolveShellReveal({
      wantsSidebar: Boolean(committedSection),
      sectionId: committedSection?.id ?? null,
      navPending: false,
      navReady: true,
      contentPending: true,
      revealedSectionId: frame1.nextRevealedSectionId,
    });
    expect(committedSection?.id).toBe('course');
    expect(frame2).toEqual({
      showSidebar: false,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: null,
    });
  });
});
