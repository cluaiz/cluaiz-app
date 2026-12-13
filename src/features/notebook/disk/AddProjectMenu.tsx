import { useRef, useState } from 'react';
import * as NotebookIcons from '../icons';
import { Button } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Dropdown } from '@cluaiz/ui/select';
import { toast } from '@cluaiz/ui/feedback';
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
            <Button ref={trigger} size="icon" aria-label="New project" aria-expanded={open} onClick={() => setOpen(!open)} className="shrink-0 rounded-[var(--radius-md)]">
                <NotebookIcons.Plus size="sm" />
            </Button>
        </Tooltip>
        <Dropdown open={open} onOpenChange={setOpen} anchorRef={trigger} align="end" panelClassName="w-72" options={[
            { value: 'workspace', label: 'Workspace', description: 'Open a folder from this computer', icon: NotebookIcons.FolderOpen, disabled: picking, onSelect: () => void pick() },
            { value: 'new', label: 'New', description: 'Made as a new folder in your default workspace', icon: NotebookIcons.FolderPlus, onSelect: onNew },
        ]} />
    </>;
}
