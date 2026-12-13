import { AlertDialog } from '@base-ui/react/alert-dialog';
import { type ReactNode, useRef, useState } from 'react';
import { cn } from '~/lib/cn';

type Props = {
  trigger: ReactNode;
  triggerClassName?: string;
  triggerDisabled?: boolean;
  title: string;
  description?: ReactNode;
  /** Extra body, e.g. a field the action needs. */
  children?: ReactNode;
  confirmLabel: string;
  tone?: 'default' | 'danger';
  busy?: boolean;
  confirmDisabled?: boolean;
  /** Resolve `true` to close; `false` keeps the dialog open to show an error. */
  onConfirm: () => Promise<boolean> | boolean;
  onOpenChange?: (open: boolean) => void;
  /** Portals render under `<body>`; pass `theme-dark` from dark-pinned islands. */
  className?: string;
};

const BUTTON =
  'inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-[0.84rem] transition-colors disabled:cursor-not-allowed disabled:opacity-50';

export const ConfirmDialog = ({
  trigger,
  triggerClassName,
  triggerDisabled,
  title,
  description,
  children,
  confirmLabel,
  tone = 'default',
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onOpenChange,
  className,
}: Props) => {
  const [open, setOpen] = useState(false);
  const [internalBusy, setInternalBusy] = useState(false);
  const pendingRef = useRef(false);
  const isBusy = busy || internalBusy;

  const change = (next: boolean) => {
    if (isBusy && !next) return;
    setOpen(next);
    onOpenChange?.(next);
  };

  const confirm = async () => {
    if (pendingRef.current || busy) return;
    pendingRef.current = true;
    setInternalBusy(true);
    try {
      const ok = await onConfirm();
      if (ok) {
        setOpen(false);
        onOpenChange?.(false);
      }
    } finally {
      pendingRef.current = false;
      setInternalBusy(false);
    }
  };

  return (
    <AlertDialog.Root open={open} onOpenChange={change}>
      <AlertDialog.Trigger
        className={triggerClassName}
        disabled={triggerDisabled}
      >
        {trigger}
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-modal modal-backdrop" />
        <AlertDialog.Popup
          className={cn(
            'fixed top-1/2 left-1/2 z-modal grid w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border border-line bg-panel p-5 text-ink shadow-2xl outline-none modal-dissolve',
            className,
          )}
        >
          <div className="grid gap-1.5">
            <AlertDialog.Title className="m-0 text-base font-semibold">
              {title}
            </AlertDialog.Title>
            {description ? (
              <AlertDialog.Description className="m-0 text-[0.84rem] leading-relaxed text-muted">
                {description}
              </AlertDialog.Description>
            ) : null}
          </div>
          {children}
          <div className="flex justify-end gap-2">
            <AlertDialog.Close
              disabled={isBusy}
              className={cn(BUTTON, 'text-muted hover:bg-mist hover:text-ink')}
            >
              取消
            </AlertDialog.Close>
            <button
              type="button"
              onClick={() => void confirm()}
              disabled={isBusy || confirmDisabled}
              className={cn(
                BUTTON,
                'font-medium text-paper',
                tone === 'danger'
                  ? 'bg-error hover:opacity-90'
                  : 'bg-primary hover:bg-primary-hover',
              )}
            >
              {isBusy ? '处理中…' : confirmLabel}
            </button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
};
