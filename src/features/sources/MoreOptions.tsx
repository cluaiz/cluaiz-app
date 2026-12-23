import { useState, type ReactNode } from 'react';
import { AccordionGroup } from '@cluaiz/ui/display';
import { SlidersHorizontal } from '@cluaiz/ui/icon';

/** What most people leave as it is, closed until it is wanted */
export function MoreOptions({ count, children }: { count: number; children: ReactNode }) {
    const [open, setOpen] = useState(false);
    return <AccordionGroup icon={<SlidersHorizontal className="h-4 w-4" />} title="More options" count={count} open={open} onToggle={() => setOpen(!open)}>
        <div className="space-y-md p-sm">{children}</div>
    </AccordionGroup>;
}
