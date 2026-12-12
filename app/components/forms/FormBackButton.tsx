import { useNavigate } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';

const canGoBackInApp = (): boolean => {
  const state = window.history.state as {
    idx?: unknown;
    __TSR_index?: unknown;
  } | null;
  if (typeof state?.__TSR_index === 'number') return state.__TSR_index > 0;
  if (typeof state?.idx === 'number') return state.idx > 0;
  if (!document.referrer) return false;
  try {
    return new URL(document.referrer).origin === window.location.origin;
  } catch {
    return false;
  }
};

/** Desktop-only; sits in DocsShell left rail (sticky). Mobile uses browser back. */
export const FormBackButton = () => {
  const navigate = useNavigate();

  const onBack = () => {
    if (canGoBackInApp()) {
      window.history.back();
      return;
    }
    void navigate({ to: '/' });
  };

  return (
    <Button
      type="button"
      variant="ghost"
      // Top-align with FormShell h1 (same line box start; no extra height hacks).
      className="h-[1.75rem] gap-1.5 px-2 py-0 leading-tight sm:h-[2rem]"
      onClick={onBack}
    >
      <span aria-hidden="true" className="text-[1.05em] leading-none">
        ←
      </span>
      返回
    </Button>
  );
};
