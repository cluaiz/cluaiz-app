import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PROJECT_MODES, type ProjectMode } from '../projectModes';
import { ActionDropdown } from '@cluaiz/ui/select';
import { Checkbox } from '@cluaiz/ui/choice';
import { Button } from '@cluaiz/ui/button';

export function ProjectModeBadges({ modes, leading, badgeClass }: {
    modes: readonly ProjectMode[]; leading?: ReactNode; badgeClass: string;
}) {
    const [expanded, setExpanded] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const labels = PROJECT_MODES.filter(({ id }) => modes.includes(id)).map(({ label }) => label);
    const count = labels.length + (leading ? 1 : 0);
    const visibleCount = (count > 2 ? 1 : 2) - (leading ? 1 : 0);
    const remaining = labels.slice(visibleCount);
    useEffect(() => () => clearTimeout(closeTimer.current), []);
    const cancelClose = () => clearTimeout(closeTimer.current);
    const closeSoon = () => {
        cancelClose();
        closeTimer.current = setTimeout(() => setExpanded(false), 160);
    };

    return <div className="flex items-center gap-1.5">
        {leading}
        {labels.slice(0, visibleCount).map((label) => <span key={label} className={badgeClass}>{label}</span>)}
        {remaining.length > 0 && <>
            <Button variant="bare" ref={trigger} type="button" className={`${badgeClass} cursor-pointer hover:text-[var(--text-primary)]`}
                aria-label="Show more project modes" aria-expanded={expanded}
                onMouseEnter={() => { cancelClose(); setExpanded(true); }} onMouseLeave={closeSoon}
                onClick={(event) => { event.stopPropagation(); cancelClose(); setExpanded(event.detail > 0 || !expanded); }}>+{remaining.length}</Button>
            <ActionDropdown triggerRef={trigger} isOpen={expanded} onClose={() => setExpanded(false)} floating align="right" className="p-xs">
                <ul aria-label="More project modes" onMouseEnter={cancelClose} onMouseLeave={closeSoon} className="space-y-xs px-sm py-xs text-sm">
                    {remaining.map((label) => <li key={label}>{label}</li>)}
                </ul>
            </ActionDropdown>
        </>}
    </div>;
}

export function ProjectModeChoices({ modes, onChange, disabled }: {
    modes: readonly ProjectMode[]; onChange: (modes: ProjectMode[]) => void; disabled?: boolean;
}) {
    return PROJECT_MODES.map(({ id, label }) => {
        const checked = modes.includes(id);
        return <label key={id} className={`flex items-center gap-sm rounded-md px-sm py-1.5 text-sm transition-colors ${disabled
            ? 'cursor-not-allowed text-[var(--text-muted)]'
            : checked ? 'cursor-pointer bg-[var(--accent-color)]/10 text-[var(--text-primary)]'
                : 'cursor-pointer text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]'}`}>
            <Checkbox checked={checked} disabled={disabled}
                onChange={(event) => onChange(event.target.checked ? [...modes, id] : modes.filter((mode) => mode !== id))} />
            {label}
        </label>;
    });
}
