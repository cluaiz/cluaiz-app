import React from 'react';
import { MoreHorizontal, PanelLeftClose, PanelLeftOpen, X } from '../icon/lucide';
import { Button } from '../button';
import { Dropdown, DropdownItem, type DropdownIcon } from '../select';

/** A row of the header's "..." menu, or a separator line. */
export type ChatWindowMenuItem =
    | { id: string; label: React.ReactNode; icon?: DropdownIcon; danger?: boolean; /** Off; `hint` can say why. */ disabled?: boolean; hint?: string; onSelect(): void }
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
    /** Ctrl+F opens and closes the search (not inside a Monaco editor). A function is asked on each key press. */
    searchShortcut?: boolean | (() => boolean);
    /** Called by the Ctrl+F shortcut with the new open state. */
    onSearchOpenChange?(open: boolean): void;
    showMenu?: boolean;
    menuItems?: ChatWindowMenuItem[];
    menuOpen?: boolean;
    onMenuOpenChange?(open: boolean): void;
    /** After the menu (the App puts the project files toggle here). */
    end?: React.ReactNode;
    /** A side-pane toggle (the App's project files pane), drawn after `end`. */
    showPaneToggle?: boolean;
    paneOpen?: boolean;
    /** The side the pane sits on; the icon mirrors for 'right'. Default 'right'. */
    paneSide?: 'left' | 'right';
    paneLabel?: string;
    onPaneToggle?(): void;
    showClose?: boolean;
    onClose?(): void;
}

/** The App chat's top bar: the model on the left; search, the "..." menu, extra buttons and close on the right. */
export function ChatWindowHeader({ modelSelector, modelSlotId, start, search, searchOpen = false, showMenu = true, menuItems = [],
    menuOpen, onMenuOpenChange, end, searchShortcut = false, onSearchOpenChange, showPaneToggle = false, paneOpen = false, paneSide = 'right',
    paneLabel = 'project files', onPaneToggle, showClose = false, onClose }: ChatWindowHeaderProps) {
    const [ownMenu, setOwnMenu] = React.useState(false);
    const menu = menuOpen ?? ownMenu;
    const setMenu = (open: boolean) => { if (menuOpen === undefined) setOwnMenu(open); onMenuOpenChange?.(open); };
    const trigger = React.useRef<HTMLButtonElement>(null);
    const live = React.useRef({ searchShortcut, searchOpen, onSearchOpenChange, setMenu });
    live.current = { searchShortcut, searchOpen, onSearchOpenChange, setMenu };
    const shortcutOn = Boolean(searchShortcut);
    React.useEffect(() => {
        if (!shortcutOn) return;
        const findInChat = (event: KeyboardEvent) => {
            const { searchShortcut: on, searchOpen: open, onSearchOpenChange: change, setMenu: closeMenu } = live.current;
            if (event.defaultPrevented || event.isComposing || !event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
                event.key.toLowerCase() !== 'f' || (typeof on === 'function' ? !on() : !on)) return;
            const target = event.composedPath()[0];
            if (target instanceof Element && target.closest('.monaco-editor')) return;
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat) return;
            closeMenu(false);
            change?.(!open);
        };
        window.addEventListener('keydown', findInChat, true);
        return () => window.removeEventListener('keydown', findInChat, true);
    }, [shortcutOn]);
    const PaneIcon = paneOpen ? PanelLeftClose : PanelLeftOpen;
    return <div className="relative z-30 flex h-[var(--control-h-md)] shrink-0 items-center justify-between gap-sm px-xs" data-chat-header>
        <div className="flex min-w-0 items-center">
            <div id={modelSlotId} className="flex min-w-0 items-center">{modelSelector}</div>
            {start}
        </div>
        <div className="relative flex shrink-0 items-center gap-xs">
            {searchOpen && search}
            {showMenu && menuItems.length > 0 && <>
                <Button ref={trigger} variant="ghost" size="icon" aria-label="Chat menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                    <MoreHorizontal size={16} />
                </Button>
                <Dropdown open={menu} onOpenChange={setMenu} anchorRef={trigger} align="end" panelClassName="w-56 !border-0">
                    {menuItems.map((item, i) => 'separator' in item
                        ? <div key={item.id ?? `sep-${i}`} role="separator" className="ui-dd-separator" />
                        : <DropdownItem key={item.id} danger={item.danger} disabled={item.disabled} hint={item.hint} icon={item.icon} onClick={() => { setMenu(false); item.onSelect(); }}>{item.label}</DropdownItem>)}
                </Dropdown>
            </>}
            {end}
            {showPaneToggle && <Button variant="ghost" size="icon" title={`${paneOpen ? 'Hide' : 'Show'} ${paneLabel}`} aria-label={`Toggle ${paneLabel}`}
                aria-expanded={paneOpen} onClick={onPaneToggle}>
                <span aria-hidden="true" className="inline-flex" style={paneSide === 'right' ? { transform: 'scaleX(-1)' } : undefined}><PaneIcon size={16} /></span>
            </Button>}
            {showClose && <Button variant="ghost" size="icon" aria-label="Close chat" title="Close chat" onClick={onClose}><X size={16} /></Button>}
        </div>
    </div>;
}
