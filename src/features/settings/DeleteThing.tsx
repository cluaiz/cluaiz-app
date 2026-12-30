import { Trash2 } from '@cluaiz/ui/icon/lucide';
import { Dialog } from '@cluaiz/ui/overlay';
import type { DeleteMode } from '../../api/engine/storage/storageUsage.api';

/** What the system calls its bin */
export const BIN = navigator.userAgent.includes('Windows') ? 'Recycle Bin' : 'Trash';

/** `forGood`: it never goes to a bin. `noBin`: the Engine refused, because there is no bin for it. `run` answers where it went, when the Engine says it. */
export interface Deleting { name: string; size?: string; forGood?: boolean; noBin?: boolean; run: (mode?: DeleteMode) => Promise<DeleteMode | undefined> }

/** Asked before every delete. Title, text, colour, icon and button all say which of the two it is, so a changed setting is seen. */
export function DeleteDialog({ thing, mode, onRun, onClose }: { thing: Omit<Deleting, 'run'>; mode: DeleteMode; onRun: () => void; onClose: () => void }) {
    const bin = mode === 'bin', size = thing.size ? `It takes ${thing.size}. ` : '';
    return <Dialog
        open
        size="sm"
        tone={bin ? 'default' : 'danger'}
        icon={bin ? <Trash2 aria-hidden="true" /> : undefined}
        title={bin ? `Move ${thing.name} to the ${BIN}?` : `Delete ${thing.name} permanently?`}
        description={bin ? `${size}You can put it back from the ${BIN}.` : `${thing.noBin ? `The ${BIN} cannot take it. ` : ''}${size}It cannot be put back.`}
        onClose={onClose}
        actions={[
            { label: 'Cancel', variant: 'ghost', onClick: onClose },
            { label: bin ? `Move to ${BIN}` : 'Delete permanently', variant: bin ? 'default' : 'destructive', onClick: onRun },
        ]}
    />;
}
