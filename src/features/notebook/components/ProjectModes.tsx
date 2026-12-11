import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PROJECT_MODES, type ProjectMode } from '../projectModes';
import { ActionDropdown } from '../../../components/ui/dropdown/ActionDropdown';
import { Checkbox } from '../../../components/ui/Checkbox';
import { Button } from '../../../components/ui/Button';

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
            <ActionDropdown triggerRef={trigger} isOpen={expanded} onClose={() => setExpanded(false)} floating align="right" className="p-1">
                <ul aria-label="More project modes" onMouseEnter={cancelClose} onMouseLeave={closeSoon} className="space-y-1 px-2 py-1 text-xs">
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
        return <label key={id} className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${disabled
            ? 'cursor-not-allowed text-[var(--text-muted)]'
            : checked ? 'cursor-pointer bg-[var(--accent-color)]/10 text-[var(--text-primary)]'
                : 'cursor-pointer text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}>
            <Checkbox checked={checked} disabled={disabled}
                onChange={(event) => onChange(event.target.checked ? [...modes, id] : modes.filter((mode) => mode !== id))} />
            {label}
        </label>;
    });
}
