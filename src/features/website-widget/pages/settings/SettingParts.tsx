import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Skeleton, toast } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { refusalText } from '../../shared/serverProblem.ts';
import { readNumber } from './settingsShape.ts';

/** `off`: why nothing in this group can be changed. It stands beside what is off. */
export function Group({ title, says, off, action, children }: { title: string; says?: string; off?: string; action?: ReactNode; children: ReactNode }) {
    return <section className="mb-xl">
        <div className="mb-sm flex items-end justify-between gap-md"><div className="min-w-0"><h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {(says || off) && <p className="m-0 mt-xs text-sm text-[var(--text-secondary)]">{[says, off].filter(Boolean).join(' ')}</p>}</div>{action}</div>
        <div className="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">{children}</div>
    </section>;
}

/** A name, one line that says what happens, and the control. `wide`: on a phone the control goes under the text. */
export function Row({ title, says, wide, children }: { title: ReactNode; says?: ReactNode; wide?: boolean; children?: ReactNode }) {
    return <div className={`flex gap-md py-md ${wide ? 'max-sm:flex-col sm:items-center' : 'items-center'}`}>
        <div className="min-w-0 flex-1"><div className="text-base text-[var(--text-primary)] [overflow-wrap:anywhere]">{title}</div>{says && <div className="mt-xs text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">{says}</div>}</div>
        {children && <div className="flex shrink-0 items-center gap-sm">{children}</div>}
    </div>;
}

export function ToggleRow({ title, says, on, disabled, onChange }: { title: string; says?: string; on: boolean; disabled?: boolean; onChange(on: boolean): void }) {
    return <Row title={title} says={says}><ToggleSwitch aria-label={title} active={on} disabled={disabled} onToggle={() => onChange(!on)} /></Row>;
}

/** Kept when the field is left or with Enter. A text that is no number, or one that was refused, goes back to what holds. */
export function NumberRow({ title, says, value, unit, most, disabled, onKeep }: { title: string; says?: string; value: number; unit: string; most: number; disabled?: boolean; onKeep(value: number): Promise<boolean> }) {
    const [typed, setTyped] = useState<string | null>(null), found = typed === null ? value : readNumber(typed, most), wrong = found === null, keeping = useRef(false);
    const keep = async () => {
        // A question that opens takes the focus, and leaving the field would ask a second time
        if (typed === null || wrong || keeping.current) return;
        keeping.current = true;
        if (found !== value) await onKeep(found);
        keeping.current = false;
        setTyped(null);
    };
    return <Row wide title={title} says={wrong ? <span role="alert" className="text-[var(--status-error)]">A number from 1 to {most.toLocaleString()}</span> : says}>
        <div className="w-28"><Input sizeVariant="sm" inputMode="numeric" aria-label={`${title}, ${unit}`} aria-invalid={wrong || undefined} disabled={disabled} value={typed ?? value.toLocaleString()} onChange={event => setTyped(event.target.value)}
            onBlur={() => { if (wrong) setTyped(null); else void keep(); }} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void keep(); } if (event.key === 'Escape' && typed !== null) { event.stopPropagation(); setTyped(null); } }} /></div>
        <span className="w-24 text-sm text-[var(--text-secondary)]">{unit}</span>
    </Row>;
}

export function WaitingRows() {
    return <div role="status" aria-label="Reading the settings" className="divide-y divide-[var(--border-color)] border-y border-[var(--border-color)]">{[0, 1, 2, 3].map(row => <div key={row} className="flex items-center gap-md py-md">
        <div className="min-w-0 flex-1 space-y-sm"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-64 max-w-full" /></div><Skeleton className="h-8 w-24" /></div>)}</div>;
}

export type Save = (name: string, work: () => Promise<void>, done?: string) => Promise<boolean>;
/** One change after the other, because each names the version it stands on. "Saved" is said only after the server has answered. */
export function useSave(): { save: Save; busy: ReadonlySet<string> } {
    const [busy, setBusy] = useState<ReadonlySet<string>>(new Set()), line = useRef<Promise<unknown>>(Promise.resolve()), here = useRef(true);
    useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
    const save = useCallback<Save>((name, work, done = 'Saved') => {
        setBusy(old => new Set(old).add(name));
        const turn = line.current.then(work).then(() => { toast.success(done); return true; }, error => { toast.error(refusalText(error), { title: 'Not saved' }); return false; })
            .finally(() => { if (here.current) setBusy(old => { const next = new Set(old); next.delete(name); return next; }); });
        line.current = turn;
        return turn;
    }, []);
    return { save, busy };
}
