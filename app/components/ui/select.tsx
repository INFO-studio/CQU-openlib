import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import { type ReactNode, useMemo } from 'react';
import { cn } from '~/lib/cn';

export type SelectOption<T extends string> = {
  value: T;
  label: string;
  icon?: ReactNode;
  muted?: boolean;
};

type Props<T extends string> = {
  value: T | null;
  options: readonly SelectOption<T>[];
  onValueChange: (value: T) => void;
  ariaLabel: string;
  placeholder?: string;
  variant?: 'field' | 'compact' | 'input-group';
  className?: string;
};

const triggerVariants = {
  field:
    'h-10 min-w-24 rounded-md border border-line bg-panel px-3 text-sm shadow-[0_0_0_0px_transparent] transition-[border-color,box-shadow,background-color] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-rule hover:bg-mist focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--c-primary-faint)] focus-visible:hover:border-primary focus-visible:hover:shadow-[0_0_0_3px_var(--c-primary-soft)] data-[popup-open]:border-primary data-[popup-open]:bg-mist data-[popup-open]:shadow-[0_0_0_3px_var(--c-primary-faint)] data-[popup-open]:hover:border-primary data-[popup-open]:hover:shadow-[0_0_0_3px_var(--c-primary-soft)] motion-reduce:transition-none',
  compact:
    'h-8 min-w-24 rounded border border-line bg-panel px-2.5 text-xs shadow-[0_0_0_0px_transparent] transition-[border-color,box-shadow,background-color] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-rule hover:bg-mist focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--c-primary-faint)] focus-visible:hover:border-primary focus-visible:hover:shadow-[0_0_0_3px_var(--c-primary-soft)] data-[popup-open]:border-primary data-[popup-open]:bg-mist data-[popup-open]:shadow-[0_0_0_3px_var(--c-primary-faint)] data-[popup-open]:hover:border-primary data-[popup-open]:hover:shadow-[0_0_0_3px_var(--c-primary-soft)] motion-reduce:transition-none',
  'input-group':
    'h-full min-w-[5.75rem] border-0 border-r border-line bg-transparent px-3 text-sm transition-colors duration-150 hover:bg-mist focus-visible:bg-mist data-[popup-open]:bg-mist',
} as const;

export const SelectField = <T extends string>({
  value,
  options,
  onValueChange,
  ariaLabel,
  placeholder = '选择',
  variant = 'field',
  className,
}: Props<T>) => {
  const selectedIcon = options.find((option) => option.value === value)?.icon;
  const items = useMemo(
    () =>
      Object.fromEntries(options.map((option) => [option.value, option.label])),
    [options],
  );

  return (
    <BaseSelect.Root
      value={value}
      items={items}
      onValueChange={(next) => {
        if (typeof next === 'string') onValueChange(next as T);
      }}
    >
      <BaseSelect.Trigger
        aria-label={ariaLabel}
        className={cn(
          'group/select inline-flex shrink-0 items-center justify-between gap-2 text-ink outline-none focus-visible:outline-none',
          triggerVariants[variant],
          className,
        )}
      >
        {selectedIcon ? (
          <span className="flex shrink-0 text-icon" aria-hidden>
            {selectedIcon}
          </span>
        ) : null}
        <BaseSelect.Value
          placeholder={placeholder}
          className="min-w-0 flex-1 truncate data-[placeholder]:text-muted"
        />
        <BaseSelect.Icon className="flex shrink-0 text-icon transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[popup-open]/select:rotate-180 motion-reduce:transition-none">
          <ChevronDown size={14} strokeWidth={2} aria-hidden />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner
          className="z-popover outline-none"
          sideOffset={6}
          alignItemWithTrigger={false}
        >
          <BaseSelect.Popup className="max-h-72 w-max min-w-[var(--anchor-width)] overflow-y-auto rounded-md border border-line bg-panel py-1 shadow-[var(--shadow-popover)] outline-none popup-dissolve">
            <BaseSelect.List className="outline-none">
              {options.map((option) => (
                <BaseSelect.Item
                  key={option.value}
                  value={option.value}
                  label={option.label}
                  className={cn(
                    'group flex min-w-max cursor-pointer select-none items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-sm text-ink outline-none',
                    'transition-[background-color,color,transform] duration-[120ms] ease-out active:scale-[0.985] motion-reduce:transition-none',
                    'data-[highlighted]:bg-primary-soft data-[selected]:font-medium',
                    option.muted && 'text-muted',
                  )}
                >
                  <span
                    className="flex w-3 shrink-0 scale-50 items-center justify-center text-primary opacity-0 transition-[opacity,transform] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-data-[selected]:scale-100 group-data-[selected]:opacity-100 motion-reduce:transition-none"
                    aria-hidden
                  >
                    <Check size={11} strokeWidth={2.5} />
                  </span>
                  {option.icon ? (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center text-icon">
                      {option.icon}
                    </span>
                  ) : null}
                  <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
};
