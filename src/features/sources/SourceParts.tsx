import type { ReactNode } from 'react';
import type { DropdownEntry } from '@cluaiz/ui/select';
import { Dropdown } from '@cluaiz/ui/select';
import { IconButton } from '@cluaiz/ui/button';
import { MoreHorizontal } from '@cluaiz/ui/icon';

/** The one column every page of a source uses */
export const Column = ({ label, children }: { label: string; children: ReactNode }) =>
    <section aria-label={label} className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto w-full max-w-3xl space-y-lg pb-xl pt-md">{children}</div></section>;

/** The first letter of a website or an API on a tile */
export const Letter = ({ name }: { name: string }) =>
    <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] text-xl font-bold text-[var(--text-primary)]">{([...name.trim()][0] ?? '?').toUpperCase()}</span>;

/** Who it is, one line about it, and what can be done with it */
export function SourceHeader({ name, title, line, children }: { name: string; title?: ReactNode; line: ReactNode; children?: ReactNode }) {
    return <header className="flex flex-wrap items-center gap-md">
        <Letter name={name} />
        <div className="min-w-0 flex-1 basis-60">
            {title ?? <h1 className="truncate text-2xl font-bold text-[var(--text-primary)]" title={name}>{name}</h1>}
            <div className="truncate text-base text-[var(--text-secondary)]">{line}</div>
        </div>
        {children && <div className="flex shrink-0 items-center gap-sm">{children}</div>}
    </header>;
}

export const Menu = ({ label, options }: { label: string; options: DropdownEntry[] }) =>
    <Dropdown align="end" panelClassName="w-52" options={options} trigger={<IconButton aria-label={label} title={label}><MoreHorizontal aria-hidden="true" /></IconButton>} />;

/** How far a piece of work is; without `done` it only shows that it goes on */
export const Bar = ({ label, done, total }: { label: string; done?: number; total?: number }) => {
    const percent = done === undefined || !total ? undefined : Math.round(done / total * 100);
    return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
        <div style={percent === undefined ? undefined : { width: `${percent}%` }} className={`h-full rounded-full bg-[var(--accent-color)] transition-[width] duration-slow ${percent === undefined ? 'w-1/3 animate-pulse' : ''}`} />
    </div>;
};
export const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="text-base text-[var(--status-error)]">{children}</p>;
/** A list of rows in one frame */
export const Rows = ({ label, children }: { label: string; children: ReactNode }) =>
    <ul aria-label={label} className="divide-y divide-[var(--border-color)] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)]">{children}</ul>;
