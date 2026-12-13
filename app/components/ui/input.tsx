import type { InputHTMLAttributes } from 'react';
import { cn } from '~/lib/cn';

/** Shared with Textarea — smooth border + soft halo transition on focus. */
export const fieldClass =
  'cquol-field mt-2 w-full rounded-md border bg-panel px-3.5 py-2.5 text-ink outline-none field-focus focus-visible:outline-none';

type Props = InputHTMLAttributes<HTMLInputElement>;

export const Input = ({ className, type = 'text', ...rest }: Props) => (
  <input
    type={type}
    className={cn('cquol-input', fieldClass, className)}
    {...rest}
  />
);
