import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { Dialog } from '@cluaiz/ui/overlay';
import type { DeleteMode, DeleteWay } from '../../api/engine/storage/storageUsage.api';

/** What the system calls its bin */
export const BIN = navigator.userAgent.includes('Windows') ? 'Recycle Bin' : 'Trash';

/** `forGood`: it never goes to a bin. `run` answers where it went, when the Engine says it. */
export interface Deleting { name: string; size?: string; forGood?: boolean; run: (way?: DeleteWay) => Promise<DeleteWay | undefined> }

/** The question before a delete. `mode` null: this Engine only deletes for good, so that is what it asks. */
export function DeleteDialog({ thing, mode, onRun, onClose }: {
    thing: Deleting; mode: DeleteMode | null; onRun: (way: DeleteWay | undefined, remember: boolean) => void; onClose: () => void;
}) {
    const [remember, setRemember] = useState(false);
    const size = thing.size ? `It takes ${thing.size}. ` : '';
    return <Dialog open size="md" tone="danger" title={`Delete ${thing.name}?`} onClose={onClose}
        description={mode ? `${size}In the ${BIN} it keeps that space until the bin is emptied.` : `${size}It is deleted for good.`}>
        {mode && <label className="flex items-center gap-sm text-base"><Checkbox checked={remember} onChange={event => setRemember(event.target.checked)} />Remember my choice</label>}
        <div className="mt-lg flex flex-wrap justify-end gap-sm">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant={mode ? 'outline' : 'destructive'} onClick={() => onRun(mode ? 'permanent' : undefined, remember)}>Delete for good</Button>
            {mode && <Button onClick={() => onRun('bin', remember)}>Move to {BIN}</Button>}
        </div>
    </Dialog>;
}
