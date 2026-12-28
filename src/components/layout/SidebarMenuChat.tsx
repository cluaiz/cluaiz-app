import { useEffect, useState, type ReactNode } from 'react';
import { Tabs } from '@cluaiz/ui/navigation';

export type SidebarSide = 'menu' | 'chat';

/**
 * Menu | Chat on top of a section's sidebar (the Website Widget, Agents). `keepChat`: a chat that was opened stays drawn
 * behind the menu, so what is typed in its box stays.
 */
export function SidebarMenuChat({ label, side, onSide, menu, chat, keepChat = false }: {
    label: string; side: SidebarSide; onSide: (side: SidebarSide) => void; menu: ReactNode; chat: ReactNode; keepChat?: boolean;
}) {
    const [seen, setSeen] = useState(side === 'chat');
    useEffect(() => { if (side === 'chat') setSeen(true); }, [side]);
    return <div className="flex h-full min-h-0 flex-col gap-sm">
        <div className="shrink-0 px-sm">
            <Tabs<SidebarSide> variant="segment" size="sm" fullWidth value={side} onChange={onSide} aria-label={`${label} sidebar mode`}
                items={[{ id: 'menu', label: 'Menu' }, { id: 'chat', label: 'Chat' }]} />
        </div>
        {side === 'menu' && menu}
        {(side === 'chat' || (keepChat && seen)) && <div className={side === 'chat' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>{chat}</div>}
    </div>;
}
