import type { ComponentPropsWithoutRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../utils/cn';

type CheckboxProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'defaultChecked'> & {
    checked: boolean;
};

export function Checkbox({ checked, className, ...props }: CheckboxProps) {
    return <span className={cn('relative inline-flex size-4 shrink-0 items-center justify-center', className)}>
        <input {...props} type="checkbox" checked={checked} className="peer sr-only" />
        <span aria-hidden="true" className={cn(
            'grid size-full place-items-center rounded-[var(--radius-sm)] border transition-[background-color,border-color,box-shadow,transform] duration-200',
            'peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent-color)]',
            'peer-active:scale-90 peer-disabled:opacity-50 motion-reduce:transition-none',
            checked
                ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--bg-primary)] shadow-[0_0_8px_color-mix(in_srgb,var(--accent-color)_30%,transparent)]'
                : 'border-[var(--text-muted)]/60 bg-[var(--bg-tertiary)] text-[var(--text-secondary)]',
        )}>
            <Check size={12} strokeWidth={2.75} className={cn(
                'transition-[transform,opacity] duration-200 motion-reduce:transition-none',
                checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
            )} />
        </span>
    </span>;
}
