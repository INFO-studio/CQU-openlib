import { useEffect } from 'react';
import { ActivitySpinner } from '~/components/ui/activity-spinner';
import type { UploadProgress } from '~/lib/formSubmit';

type Props = {
  open: boolean;
  progress: UploadProgress;
};

/**
 * Full-viewport submit veil: spinner only when no files;
 * spinner + short caption when uploading / posting after files.
 */
export const SubmitProgressOverlay = ({ open, progress }: Props) => {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (!open) return null;

  const percent =
    typeof progress.fileProgress === 'number'
      ? `（${Math.round(progress.fileProgress * 100)}%）`
      : '';

  const caption =
    progress.fileTotal > 0
      ? progress.phase === 'upload'
        ? `上传文件中...${progress.fileIndex}/${progress.fileTotal}${percent}`
        : '提交表单中...'
      : null;

  return (
    <div
      className="fixed inset-0 z-popover flex items-center justify-center bg-backdrop px-6 backdrop-blur-md"
      role="alertdialog"
      aria-busy="true"
      aria-live="polite"
      aria-label="正在提交"
    >
      <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-elev px-6 py-5 text-primary shadow-[var(--shadow-popover)]">
        <ActivitySpinner size={36} label="正在提交" />
        {caption ? (
          <p className="m-0 text-center text-sm font-medium text-ink">
            {caption}
          </p>
        ) : null}
      </div>
    </div>
  );
};
