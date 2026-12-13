import { describe, expect, it } from 'vite-plus/test';
import { resolveShellReveal } from '~/lib/shellReveal';

describe('resolveShellReveal', () => {
  it('holds all four regions on direct entry until both sidebar and content settle', () => {
    // Both still loading
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'course',
        navPending: true,
        navReady: false,
        contentPending: true,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: false,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: null,
    });

    // Content finished first, sidebar still loading -> hold content so all 4 appear together
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'course',
        navPending: true,
        navReady: false,
        contentPending: false,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: false,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: null,
    });

    // Sidebar finished first, content still loading -> hold sidebar so it does not pop in early
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'course',
        navPending: false,
        navReady: true,
        contentPending: true,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: false,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: null,
    });

    // Both finished -> reveal sidebar, title, body, and right TOC in the same frame
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'course',
        navPending: false,
        navReady: true,
        contentPending: false,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: true,
      showContent: true,
      stagePending: false,
      nextRevealedSectionId: 'course',
    });
  });

  it('holds the new section sidebar when switching top-level tabs until page content settles', () => {
    // Switching from 'course' to 'life': navIndex is already cached, /life.md is still loading
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'life',
        navPending: false,
        navReady: true,
        contentPending: true,
        revealedSectionId: 'course',
      }),
    ).toEqual({
      showSidebar: false,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: null,
    });

    // Once /life.md resolves, all 4 regions reveal simultaneously
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'life',
        navPending: false,
        navReady: true,
        contentPending: false,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: true,
      showContent: true,
      stagePending: false,
      nextRevealedSectionId: 'life',
    });
  });

  it('keeps the left sidebar visible during in-section navigation while holding title, body, and TOC', () => {
    // Navigating from /course/A to /course/B via left sidebar
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'course',
        navPending: false,
        navReady: true,
        contentPending: true,
        revealedSectionId: 'course',
      }),
    ).toEqual({
      showSidebar: true,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: 'course',
    });

    // Once /course/B settles, title + body + right TOC appear together
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'course',
        navPending: false,
        navReady: true,
        contentPending: false,
        revealedSectionId: 'course',
      }),
    ).toEqual({
      showSidebar: true,
      showContent: true,
      stagePending: false,
      nextRevealedSectionId: 'course',
    });
  });

  it('reveals whichever parts succeeded when one side fails to load', () => {
    // Sidebar failed (navPending=false, navReady=false), content succeeded (contentPending=false)
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'academic',
        navPending: false,
        navReady: false,
        contentPending: false,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: true,
      showContent: true,
      stagePending: false,
      nextRevealedSectionId: null,
    });

    // Sidebar succeeded (navPending=false, navReady=true), content failed (contentPending=false)
    expect(
      resolveShellReveal({
        wantsSidebar: true,
        sectionId: 'academic',
        navPending: false,
        navReady: true,
        contentPending: false,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: true,
      showContent: true,
      stagePending: false,
      nextRevealedSectionId: 'academic',
    });
  });

  it('resets revealedSectionId on sidebar-less routes and reveals content on settle', () => {
    expect(
      resolveShellReveal({
        wantsSidebar: false,
        sectionId: null,
        navPending: true,
        navReady: false,
        contentPending: true,
        revealedSectionId: 'course',
      }),
    ).toEqual({
      showSidebar: true,
      showContent: false,
      stagePending: true,
      nextRevealedSectionId: null,
    });

    expect(
      resolveShellReveal({
        wantsSidebar: false,
        sectionId: null,
        navPending: true,
        navReady: false,
        contentPending: false,
        revealedSectionId: null,
      }),
    ).toEqual({
      showSidebar: true,
      showContent: true,
      stagePending: false,
      nextRevealedSectionId: null,
    });
  });
});
