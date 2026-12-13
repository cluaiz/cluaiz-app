import type { ComponentPropsWithoutRef } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../utils/cn';

type CheckboxProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'defaultChecked'> & {
    checked: boolean;
};

export function Checkbox({ checked, className, ...props }: CheckboxProps) {
    return <span className={cn('group relative inline-flex size-4 shrink-0 items-center justify-center', className)}>
        <input {...props} type="checkbox" checked={checked} className="peer sr-only" />
        <span aria-hidden="true" className={cn(
            'grid size-full place-items-center rounded-sm border transition-[background-color,border-color,scale] duration-fast ease-standard',
            'peer-focus-visible:outline-solid peer-focus-visible:outline-[length:var(--focus-ring-w)] peer-focus-visible:outline-offset-[var(--focus-ring-w)] peer-focus-visible:outline-[var(--focus-ring-color)]',
            // A 16px box needs more than --press-scale to show the press, so it shrinks to 90%.
            'peer-active:scale-90 peer-disabled:opacity-disabled motion-reduce:transition-none',
            checked
                ? 'border-[var(--accent-color)] bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                : 'border-[var(--border-strong)] group-hover:border-[var(--text-muted)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]',
        )}>
            <Check size={12} strokeWidth={2.75} className={cn(
                'transition-[scale,opacity] duration-fast ease-standard motion-reduce:transition-none',
                checked ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
            )} />
        </span>
    </span>;
}
