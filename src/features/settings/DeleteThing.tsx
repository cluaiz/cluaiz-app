import { Button } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
import type { DeleteMode } from '../../api/engine/storage/storageUsage.api';

/** What the system calls its bin */
export const BIN = navigator.userAgent.includes('Windows') ? 'Recycle Bin' : 'Trash';

/** `forGood`: it never goes to a bin. `noBin`: the Engine refused, because there is no bin for it. `run` answers where it went, when the Engine says it. */
export interface Deleting { name: string; size?: string; forGood?: boolean; noBin?: boolean; run: (mode?: DeleteMode) => Promise<DeleteMode | undefined> }

/** Asked before every delete. Title, text, colour and button all say which of the two it is, so a changed setting is seen. */
export function DeleteDialog({ thing, mode, onRun, onClose }: { thing: Deleting; mode: DeleteMode; onRun: () => void; onClose: () => void }) {
    const bin = mode === 'bin', size = thing.size ? `It takes ${thing.size}. ` : '';
    return <Dialog open size="sm" tone={bin ? 'default' : 'danger'} title={bin ? `Move ${thing.name} to the ${BIN}?` : `Delete ${thing.name} permanently?`} onClose={onClose}
        description={bin ? `${size}You can put it back from the ${BIN}.` : `${thing.noBin ? `The ${BIN} cannot take it. ` : ''}${size}It cannot be put back.`}>
        <div className="mt-lg flex flex-wrap justify-end gap-sm">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant={bin ? 'default' : 'destructive'} onClick={onRun}>{bin ? `Move to ${BIN}` : 'Delete permanently'}</Button>
        </div>
    </Dialog>;
}
