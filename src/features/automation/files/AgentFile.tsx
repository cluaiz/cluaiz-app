import { useCallback, useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState, PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { FileText, Pencil } from '@cluaiz/ui/icon';
import { errorMessage } from '../../../api/client/errors';
import { joinPath, listFolder, writeText, type DiskEntry } from '../../notebook/disk/diskApi';
import { DiskFileView } from '../../notebook/disk/DiskFileView';

/** One Markdown file at a fixed place (the global CLUAIZ.md) in the Work page's file view. A file that is not
 * there yet is offered to write. */
export function AgentFile({ folder, name, what }: { folder: string; name: string; what: string }) {
    const [entry, setEntry] = useState<DiskEntry | null | undefined>(undefined);
    const [error, setError] = useState('');
    const load = useCallback(() => listFolder(folder)
        .then(entries => setEntry(entries.find(item => !item.isFolder && item.name === name) ?? null))
        .catch(reason => setError(errorMessage(reason))), [folder, name]);
    useEffect(() => { void load(); }, [load]);
    const write = async () => {
        try { await writeText(joinPath(folder, name), '# Global\n'); await load(); }
        catch (reason) { toast.error(`Could not write ${name}: ${errorMessage(reason)}`); }
    };

    if (error) return <p role="alert" className="text-base text-[var(--status-error)]">{error}</p>;
    if (entry === undefined) return <PageSkeleton variant="document" label={`Loading ${name}`} />;
    if (entry === null) return <EmptyState icon={<FileText className="h-6 w-6" />} title={`No ${name} yet`}
        description={<>{what}<br /><span className="font-mono text-sm break-all">{joinPath(folder, name)}</span></>}
        action={<Button onClick={() => void write()}><Pencil className="h-4 w-4" /> Write {name}</Button>} />;
    return <DiskFileView entry={entry} revision={0} rich edge={false} />;
}
