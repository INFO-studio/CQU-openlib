export type ShellRevealInput = {
  /** Whether the current route belongs to a sidebar-backed section. */
  wantsSidebar: boolean;
  /** Section ID of the current route (`null` for home, forms, or full-bleed pages). */
  sectionId: string | null;
  /** True while `/nav-index.json` is still loading with neither data nor error yet. */
  navPending: boolean;
  /** True once `/nav-index.json` has resolved with valid index data. */
  navReady: boolean;
  /** True while the main page body (title + content + right TOC) is still loading. */
  contentPending: boolean;
  /** Section ID whose left sidebar was already revealed on the previous screen. */
  revealedSectionId: string | null;
};

export type ShellRevealState = {
  /** Whether the left sidebar slot should render its resolved content (tree or error). */
  showSidebar: boolean;
  /** Whether the main column (title + body) and right TOC should render together. */
  showContent: boolean;
  /** Whether the coordinated reveal stage is still waiting (drives deferred skeletons). */
  stagePending: boolean;
  /** Next `revealedSectionId` to commit after rendering this state. */
  nextRevealedSectionId: string | null;
};

/**
 * Coordinates reveal timing across the four document shell regions:
 * left sidebar, page title, page body, and right heading TOC.
 *
 * - Direct entry or top-level section switch (`revealedSectionId !== sectionId`):
 *   waits until BOTH sidebar and page content have settled (loaded or errored),
 *   then reveals all four regions in the same frame (showing whichever parts
 *   succeeded alongside error states for any part that failed).
 * - In-section navigation via the left sidebar (`revealedSectionId === sectionId`
 *   with sidebar data already loaded): keeps the left sidebar steady on screen
 *   while holding title, body, and right TOC until the new page settles, then
 *   reveals those three regions together in the same frame.
 */
export const resolveShellReveal = ({
  wantsSidebar,
  sectionId,
  navPending,
  navReady,
  contentPending,
  revealedSectionId,
}: ShellRevealInput): ShellRevealState => {
  if (!wantsSidebar || sectionId === null) {
    return {
      showSidebar: true,
      showContent: !contentPending,
      stagePending: contentPending,
      nextRevealedSectionId: null,
    };
  }

  const sidebarStable =
    navReady && revealedSectionId !== null && revealedSectionId === sectionId;

  if (sidebarStable) {
    return {
      showSidebar: true,
      showContent: !contentPending,
      stagePending: contentPending,
      nextRevealedSectionId: sectionId,
    };
  }

  const allSettled = !navPending && !contentPending;
  return {
    showSidebar: allSettled,
    showContent: allSettled,
    stagePending: !allSettled,
    nextRevealedSectionId: allSettled && navReady ? sectionId : null,
  };
};
