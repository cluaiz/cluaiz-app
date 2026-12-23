import type { ComponentType, ReactNode, SVGProps } from 'react';
import { countInside } from './disk';
import { KIND_LOOK } from './look';
import type { Source } from './record';
import { Rows } from './SourceParts';

/** What happens on an add page, in three steps; it makes room for the real thing as soon as there is some */
export const Steps = ({ steps }: { steps: { icon: ComponentType<SVGProps<SVGSVGElement>>; title: string; text: string }[] }) =>
    <ol aria-label="What happens" className="grid gap-lg border-t border-[var(--border-color)] pt-lg sm:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }) => <li key={title} className="flex gap-md">
            <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
            <span className="min-w-0 space-y-xs">
                <span className="block text-base font-semibold text-[var(--text-primary)]">{title}</span>
                <span className="block text-sm text-[var(--text-secondary)]">{text}</span>
            </span>
        </li>)}
    </ol>;

/** The sources of one kind that are here already */
export function Existing({ label, sources, onOpen }: { label: string; sources: Source[]; onOpen: (source: Source) => void }) {
    if (!sources.length) return null;
    return <section aria-label={label} className="space-y-md pt-lg">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">{label}</h2>
        <Rows label={label}>{sources.map(source => {
            const Icon = KIND_LOOK[source.kind].icon!;
            return <li key={source.id}><button type="button" onClick={() => onOpen(source)}
                className="flex w-full cursor-pointer items-center gap-md px-lg py-md text-left text-base hover:bg-[var(--bg-tertiary)] focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]">
                <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
                <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]" title={source.name}>{source.name}</span>
                <span className="shrink-0 text-sm text-[var(--text-secondary)]">{countInside(source).join(', ')}</span>
            </button></li>;
        })}</Rows>
    </section>;
}

/** The first look of an add page: one group in the upper middle, at the top as soon as there is a list below it */
export const AddTop = ({ title, text, calm, children }: { title: string; text: string; calm: boolean; children: ReactNode }) =>
    <div className={`space-y-lg ${calm ? 'pt-[10vh]' : ''}`}>
        <header className="space-y-xs">
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
            <p className="text-base text-[var(--text-secondary)]">{text}</p>
        </header>
        {children}
    </div>;
