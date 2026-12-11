import { useRef, useState } from 'react';
import * as NotebookIcons from '../icons';
import { Button } from '../../../components/ui/Button';
import { Tooltip } from '../../../components/ui/tooltip';
import { ActionDropdown } from '../../../components/ui/dropdown/ActionDropdown';
import { toast } from '../../../components/ui/toast';
import { projectsApi } from '../../../api/engine/projects/projects.api';
import { errorText } from './diskApi';

/**
 * The Work page's "+": select an existing folder without switching the Engine workspace,
 * or start a new project, made as a new folder in the default Cluaiz workspace. An opened folder stays where it is.
 */
export function AddProjectMenu({ onAdd, onNew }: {
    onAdd: (path: string) => Promise<void>; onNew: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [picking, setPicking] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const row = 'w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-start gap-2.5 cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] disabled:opacity-50';

    const pick = async () => {
        setOpen(false);
        if (picking) return;
        setPicking(true);
        try {
            const path = await projectsApi.pickFolder();
            if (path) await onAdd(path);
        } catch (error) {
            toast.error(errorText(error));
        } finally { setPicking(false); }
    };

    return <>
        <Tooltip title="New project" position="bottom">
            <Button ref={trigger} size="icon" aria-label="New project" aria-expanded={open} onClick={() => setOpen(!open)} className="shrink-0 rounded-xl">
                <NotebookIcons.Plus size="sm" />
            </Button>
        </Tooltip>
        <ActionDropdown isOpen={open} onClose={() => setOpen(false)} triggerRef={trigger} floating align="right" className="w-72 p-1.5">
            <Button variant="bare" type="button" className={row} disabled={picking} onClick={() => void pick()}>
                <NotebookIcons.FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span><span className="block">Workspace</span><span className="block text-px-11 font-normal text-[var(--text-muted)]">Open a folder from this computer</span></span>
            </Button>
            <Button variant="bare" type="button" className={row} onClick={() => { setOpen(false); onNew(); }}>
                <NotebookIcons.FolderPlus className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                <span><span className="block">New</span><span className="block text-px-11 font-normal text-[var(--text-muted)]">Made as a new folder in your default workspace</span></span>
            </Button>
        </ActionDropdown>
    </>;
}
