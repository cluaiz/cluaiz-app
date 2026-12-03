import { useEffect, useState } from 'react';
import { Icons } from '../../../components/animate-ui/icons';
import { Button } from '../../../components/ui/Button';
import { StorageRulePanel } from '../../settings/ChatStorageSettings';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { DiskFolder } from '../disk/DiskFolder';
import { errorText, listFolder } from '../disk/diskApi';

type FolderState =
    | { status: 'loading' }
    | { status: 'ready'; path: string; name: string }
    | { status: 'unavailable'; message: string };

export function ProjectAgentPage({ path, title, projectId, onBack }: { path?: string; title: string; projectId: string; onBack: () => void }) {
    const [storageOpen, setStorageOpen] = useState(false);
    const [folder, setFolder] = useState<FolderState>({ status: 'loading' });

    useEffect(() => {
        if (!path) {
            setFolder({ status: 'unavailable', message: 'This project does not have a folder on disk.' });
            return;
        }

        let cancelled = false;
        setFolder({ status: 'loading' });
        listFolder(path).then((entries) => {
            if (cancelled) return;
            const find = (name: string) => entries.find((entry) => entry.isFolder && entry.name === name);
            const agent = find('.agents') ?? find('.agent');
            setFolder(agent
                ? { status: 'ready', path: agent.path, name: agent.name }
                : { status: 'unavailable', message: 'No .agents or .agent folder was found in this project.' });
        }).catch((error) => {
            if (!cancelled) setFolder({ status: 'unavailable', message: errorText(error) });
        });
        return () => { cancelled = true; };
    }, [path]);

    return (
        <section data-work-scroll aria-label="Project agent files" className="flex min-h-0 flex-1 flex-col overflow-clip pb-3">
            <div className="mx-auto w-full px-3 pt-6 flex min-h-0 flex-1 flex-col">
                <header className="mb-6 flex shrink-0 items-center gap-3">
                    <Button variant="ghost" size="icon" onClick={onBack} aria-label="Back to project">
                        <Icons.ArrowLeft size="sm" />
                    </Button>
                    <div className="min-w-0">
                        <h1 className="text-lg font-bold">Agent</h1>
                        <p className="truncate text-xs text-[var(--text-muted)]">{title}</p>
                    </div>
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setStorageOpen(true)}>Storage rule</Button>
                </header>
                {folder.status === 'ready'
                    ? <DiskFolder root={folder.path} rootName={folder.name} />
                    : <p role="status" className="text-sm text-[var(--text-muted)]">
                        {folder.status === 'loading' ? 'Looking for agent files…' : folder.message}
                    </p>}
            </div>
            {storageOpen && <Dialog open onOpenChange={setStorageOpen}>
                <DialogContent>
                    <DialogHeader><DialogTitle>Project storage rule</DialogTitle></DialogHeader>
                    <StorageRulePanel level="project" id={projectId} />
                </DialogContent>
            </Dialog>}
        </section>
    );
}
