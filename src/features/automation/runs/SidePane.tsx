import type { ReactNode } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { X } from '@cluaiz/ui/icon';
import { Drawer } from '@cluaiz/ui/overlay';

/** Details beside a list where there is room, else a panel over it */
export function SidePane({ wide, title, onClose, children }: { wide: boolean; title: string; onClose: () => void; children: ReactNode }) {
    if (!wide) return <Drawer open onClose={onClose} title={title}><div className="-m-lg h-[calc(100%+2*var(--space-lg))]">{children}</div></Drawer>;
    return <aside aria-label="Details" className="flex w-[400px] shrink-0 flex-col border-l border-[var(--border-color)]">
        <div className="flex h-10 shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md"><h2 className="m-0 min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]" title={title}>{title}</h2>
            <IconButton size="sm" aria-label="Close details" onClick={onClose}><X size={16} /></IconButton></div>
        <div className="min-h-0 flex-1">{children}</div>
    </aside>;
}
