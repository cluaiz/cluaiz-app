import React from 'react';
import { MoreHorizontal, X } from '../icon';
import { Button } from '../button';
import { Dropdown, DropdownItem, type DropdownIcon } from '../select';

/** A row of the header's "..." menu, or a separator line. */
export type ChatWindowMenuItem =
    | { id: string; label: React.ReactNode; icon?: DropdownIcon; danger?: boolean; onSelect(): void }
    | { separator: true; id?: string };

export interface ChatWindowHeaderProps {
    /** The model selector, drawn top-left (model name + chevron). */
    modelSelector?: React.ReactNode;
    /** An element id for the model place, so a composer can portal its own selector into the header. */
    modelSlotId?: string;
    /** After the model (the App puts Unload here). */
    start?: React.ReactNode;
    /** The open search field (ChatSearchField), drawn before the menu while `searchOpen`. */
    search?: React.ReactNode;
    searchOpen?: boolean;
    showMenu?: boolean;
    menuItems?: ChatWindowMenuItem[];
    menuOpen?: boolean;
    onMenuOpenChange?(open: boolean): void;
    /** After the menu (the App puts the project files toggle here). */
    end?: React.ReactNode;
    showClose?: boolean;
    onClose?(): void;
}

/** The App chat's top bar: the model on the left; search, the "..." menu, extra buttons and close on the right. */
export function ChatWindowHeader({ modelSelector, modelSlotId, start, search, searchOpen = false, showMenu = true, menuItems = [],
    menuOpen, onMenuOpenChange, end, showClose = false, onClose }: ChatWindowHeaderProps) {
    const [ownMenu, setOwnMenu] = React.useState(false);
    const menu = menuOpen ?? ownMenu;
    const setMenu = (open: boolean) => { if (menuOpen === undefined) setOwnMenu(open); onMenuOpenChange?.(open); };
    const trigger = React.useRef<HTMLButtonElement>(null);
    return <div className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-sm px-sm @lg/chat:px-lg" data-chat-header>
        <div className="flex min-w-0 items-center">
            <div id={modelSlotId} className="flex min-w-0 items-center">{modelSelector}</div>
            {start}
        </div>
        <div className="relative flex shrink-0 items-center gap-xs">
            {searchOpen && search}
            {showMenu && menuItems.length > 0 && <>
                <Button ref={trigger} variant="ghost" size="icon" aria-label="Chat menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                    <MoreHorizontal size={18} />
                </Button>
                <Dropdown open={menu} onOpenChange={setMenu} anchorRef={trigger} align="end" panelClassName="w-56">
                    {menuItems.map((item, i) => 'separator' in item
                        ? <div key={item.id ?? `sep-${i}`} role="separator" className="ui-dd-separator" />
                        : <DropdownItem key={item.id} danger={item.danger} icon={item.icon} onClick={() => { setMenu(false); item.onSelect(); }}>{item.label}</DropdownItem>)}
                </Dropdown>
            </>}
            {end}
            {showClose && <Button variant="ghost" size="icon" aria-label="Close chat" title="Close chat" onClick={onClose}><X size={18} /></Button>}
        </div>
    </div>;
}
