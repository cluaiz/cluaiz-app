import { useState, type ReactNode } from 'react';
import { Dialog } from '@cluaiz/ui/overlay';
import { Input } from '@cluaiz/ui/input';

/** A name asked for and checked as it is typed: F2 on a step or trigger (n8n opens a rename prompt with the name
 * selected), a new group's name, a new automation's name. `choices` replace the one submit button. */
export function RenameDialog({ name, problem, onRename, onClose, title, note, choices }: {
    name: string; problem: (to: string) => string | null; onRename: (to: string) => void; onClose: () => void;
    title?: string; note?: ReactNode; choices?: { label: string; onPick: (to: string) => void }[];
}) {
    const [value, setValue] = useState(name);
    const clean = value.trim(), error = clean ? problem(clean) : 'Type a name';
    const picks = choices ?? [{ label: 'Rename', onPick: onRename }];
    return <Dialog open onClose={onClose} size="sm" title={title ?? `Rename ${name}`}
        onSubmit={() => { if (!error) picks[picks.length - 1].onPick(clean); }}
        actions={[{ label: 'Cancel', variant: 'ghost', onClick: onClose },
            ...picks.map((pick, index) => index === picks.length - 1
                ? { label: pick.label, type: 'submit' as const, disabled: Boolean(error) }
                : { label: pick.label, variant: 'outline' as const, disabled: Boolean(error), onClick: () => { if (!error) pick.onPick(clean); } })]}>
        <div className="space-y-md">
            <Input autoFocus onFocus={event => event.currentTarget.select()} value={value} onChange={event => setValue(event.target.value)}
                aria-label="New name" error={clean === name ? undefined : error ?? undefined} />
            <p className="text-sm text-[var(--text-muted)]">{note ?? <>Lines to this step and every <code>steps.{name}</code> in the automation take the new name.</>}</p>
        </div>
    </Dialog>;
}
