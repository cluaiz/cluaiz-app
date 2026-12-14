import React from 'react';
import { MessageContextMenu } from './MessageContextMenu';
import { GlobalChatContextMenu } from './GlobalChatContextMenu';
import { ChatMessageSelectionBar, TextSelectionPopover } from './ChatSelectionTools';
import type { ChatWindowMessage } from './ChatWindowMessages';
import { RotateCcw, Volume2, Lucide } from '../icon';
import { Button } from '../button';
import { chatPart, resolveChatMenuItems, type ChatMenuItems } from './chatItems';
import { CHAT_PANEL_IDS, ChatWindowPanelDialogs, hasChatPanel, type ChatPanelId, type ChatWindowPanels } from './ChatWindowPanels';

/** Right-click menu rows of a message: edit, reply, copy, pin, star, select, delete. */
export type ChatMessageAction = 'edit' | 'reply' | 'copy' | 'pin' | 'star' | 'select' | 'delete';

export interface ChatWindowMenuProps {
    /** Right-click on a message opens the message menu (reactions row, Edit, Reply, Copy, Pin, Star, Select, Delete). */
    showMessageMenu?: boolean;
    /** Right-click on the list outside a message opens the chat menu (AI Memory, Conversation Memory, Context Diagnostics, Archive, Close chat). */
    showChatMenu?: boolean;
    /** Selecting text in a message shows the Copy / Reply popover. */
    showSelectionPopover?: boolean;
    /** In selection mode the bottom area becomes the "N Selected" bar with Copy and Delete. */
    showSelectionBar?: boolean;
    /** Only Copy and Select stay in the message menu; no reactions, no Reply in the popover, no Delete in the bar. */
    readOnly?: boolean;
    /** Edit shows for a message when this returns true. */
    canEditMessage?(message: ChatWindowMessage, index: number): boolean;
    /** Any message menu row. Copy and Select are also done by the window itself. */
    onMessageAction?(action: ChatMessageAction, message: ChatWindowMessage, index: number): void;
    onMessageReact?(emoji: string, message: ChatWindowMessage, index: number): void;
    /** Archive and Close chat rows of the chat menu (action ids of GlobalChatContextMenu); without it those rows are hidden. */
    onChatAction?(action: string): void;
    /** AI Memory, Conversation Memory and Context Diagnostics: their data opens the dialog from the chat menu; a dialog without data has no row. */
    panels?: ChatWindowPanels;
    chatMenu?: { isArchived?: boolean; isPrivateChat?: boolean; allowArchive?: boolean };
    /** Reply in the selection popover. */
    onReplySelection?(reply: { text: string; messageIndex: number; type: 'selection' }): void;
    /** Selection mode, controlled or own state. */
    selecting?: boolean;
    onSelectingChange?(selecting: boolean): void;
    selectedIndices?: number[];
    onSelectedIndicesChange?(indices: number[]): void;
    /** Delete in the selection bar, highest index first. */
    onDeleteMessages?(indices: number[]): void;
    /** Rows of the message menu: a list, or a function of the built-in rows, the message and its index (hide, reorder, add). */
    messageMenuItems?: ChatMenuItems<[ChatWindowMessage, number]>;
    /** Rows of the menu on your own messages (after messageMenuItems): Edit, Reply, Copy, Pin, Star, Select, Delete; no reactions. */
    userMessageMenuItems?: ChatMenuItems<[ChatWindowMessage, number]>;
    /** Rows of the menu on answers (after messageMenuItems): Reply, Copy, Read aloud, Retry, Pin, Star, Select, Delete. */
    assistantMessageMenuItems?: ChatMenuItems<[ChatWindowMessage, number]>;
    /** The reactions row of the message menu, on answers only; shown only with onMessageReact. Default true. */
    showMessageMenuReactions?: boolean;
    /** Rows of the chat menu (right-click outside a message). */
    chatMenuItems?: ChatMenuItems;
    /** Highlight in the selection popover: marks the selected text in the message (saved by the host in `highlights`). */
    onHighlightSelection?(text: string, messageIndex: number): void;
    /** A click on a saved highlight opens a "Remove highlight" menu. */
    onRemoveHighlight?(text: string, messageIndex: number): void;
    /** Buttons of the selection popover (Copy, Reply, Highlight), with the selected text and its message index. */
    selectionMenuItems?: ChatMenuItems<[string, number]>;
}

/** Message menu rows that only call onMessageAction; without it they are hidden (Copy and Select work on their own). */
const HOST_ACTIONS = new Set(['edit', 'reply', 'pin', 'star', 'delete']);

/** What a row needs to open the menus; renderMessage gets it as its third argument. */
export interface ChatWindowRowHandlers {
    selectable: boolean;
    selected: boolean;
    onToggleSelect(): void;
    onContextMenu(event: React.MouseEvent, index: number): void;
    onMouseUp(): void;
}

type Point = { x: number; y: number };

/** State and menus of ChatWindow's right-click menus, selection popover and selection bar. */
export function useChatWindowMenus(p: ChatWindowMenuProps, messages: ChatWindowMessage[], speak?: (message: ChatWindowMessage) => void) {
    const { showMessageMenu = true, showChatMenu = true, showSelectionPopover = true, showSelectionBar = true, readOnly = false } = p;
    const [msgMenu, setMsgMenu] = React.useState<Point & { index: number } | null>(null);
    const [chatMenu, setChatMenu] = React.useState<Point | null>(null);
    const [textMenu, setTextMenu] = React.useState<Point & { text: string; messageIndex: number } | null>(null);
    const [markMenu, setMarkMenu] = React.useState<Point & { text: string; messageIndex: number } | null>(null);
    const [ownSelecting, setOwnSelecting] = React.useState(false);
    const [ownSelected, setOwnSelected] = React.useState<number[]>([]);
    const selecting = p.selecting ?? ownSelecting, selected = p.selectedIndices ?? ownSelected;
    const setSelecting = (on: boolean) => { if (p.selecting === undefined) setOwnSelecting(on); p.onSelectingChange?.(on); };
    const setSelected = (list: number[]) => { if (p.selectedIndices === undefined) setOwnSelected(list); p.onSelectedIndicesChange?.(list); };

    React.useEffect(() => {
        if (!textMenu) return;
        const close = () => setTextMenu(null);
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [textMenu]);
    React.useEffect(() => {
        if (!markMenu) return;
        const close = (e: MouseEvent) => { if (!(e.target instanceof Element && e.target.closest('[data-highlight-menu]'))) setMarkMenu(null); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [markMenu]);
    /** A saved highlight was clicked (ChatUserText): the Remove highlight menu opens there. */
    const onHighlightClick = p.onRemoveHighlight && !readOnly ? (at: Point & { text: string; messageIndex: number }) => setMarkMenu(at) : undefined;

    // Rows may be memoised (the App's MessageBubble), so their handlers read the latest state through a ref
    const live = React.useRef({ selected, setSelected, showMessageMenu, showSelectionPopover });
    live.current = { selected, setSelected, showMessageMenu, showSelectionPopover };
    const rowHandlers = (index: number): ChatWindowRowHandlers => ({
        selectable: selecting, selected: selected.includes(index),
        onToggleSelect: () => { const { selected: now, setSelected: set } = live.current; set(now.includes(index) ? now.filter(i => i !== index) : [...now, index]); },
        onContextMenu: (e, i) => {
            if (!live.current.showMessageMenu) return;
            e.preventDefault(); e.stopPropagation();
            setMsgMenu({ x: e.clientX, y: e.clientY, index: i });
        },
        onMouseUp: () => {
            if (!live.current.showSelectionPopover) return;
            const sel = window.getSelection();
            const text = sel && sel.rangeCount > 0 ? sel.toString().trim() : '';
            if (!text || !sel) { setTextMenu(null); return; }
            const rect = sel.getRangeAt(0).getBoundingClientRect();
            setTextMenu({ x: rect.left + rect.width / 2, y: rect.top - 5, text, messageIndex: index });
        },
    });
    const onListContextMenu = (e: React.MouseEvent) => {
        if (!chatPart(showChatMenu, p.onChatAction ?? p.chatMenuItems ?? (CHAT_PANEL_IDS.some(id => hasChatPanel(p.panels, id)) || undefined)) || messages.length === 0) return;
        if (e.target instanceof Element && e.target.closest('[data-message-index]')) return;
        e.preventDefault();
        setChatMenu({ x: e.clientX, y: e.clientY });
    };

    const target = msgMenu ? messages[msgMenu.index] : undefined;
    const runAction = (action: string) => {
        if (!msgMenu || !target) return;
        const act = action as ChatMessageAction, i = msgMenu.index;
        if (readOnly && act !== 'copy' && act !== 'select') return;
        if (act === 'copy') void navigator.clipboard?.writeText(target.text);
        if (act === 'select') { setSelecting(true); setSelected([i]); }
        p.onMessageAction?.(act, target, i);
        setMsgMenu(null);
    };

    const menus = <>
        {msgMenu && target && <MessageContextMenu x={msgMenu.x} y={msgMenu.y} isOpen isPinned={Boolean(target.pinned)} isStarred={Boolean(target.starred)}
            readOnly={readOnly} canEdit={!readOnly && target.role === 'user' && Boolean(p.canEditMessage?.(target, msgMenu.index))} onClose={() => setMsgMenu(null)}
            onAction={runAction} onReact={emoji => { if (!readOnly) p.onMessageReact?.(emoji, target, msgMenu.index); }}
            showReactions={target.role === 'assistant' && chatPart(p.showMessageMenuReactions, p.onMessageReact)}
            customizeActions={d => {
                const own = p.onMessageAction ? d : d.filter(r => !HOST_ACTIONS.has(r.id));
                const at = own.findIndex(r => r.id === 'copy') + 1;
                const extra = target.role !== 'assistant' || target.streaming ? [] : [
                    ...(speak && target.text ? [{ id: 'speak', label: 'Read aloud', icon: Volume2, onSelect: () => speak(target) }] : []),
                    ...(target.onRetry ? [{ id: 'retry', label: 'Retry', icon: RotateCcw, onSelect: () => target.onRetry?.() }] : []),
                ];
                const rows = resolveChatMenuItems([...own.slice(0, at), ...extra, ...own.slice(at)], p.messageMenuItems, target, msgMenu.index);
                return resolveChatMenuItems(rows, target.role === 'user' ? p.userMessageMenuItems : p.assistantMessageMenuItems, target, msgMenu.index);
            }} />}
        {chatMenu && <GlobalChatContextMenu x={chatMenu.x} y={chatMenu.y} isOpen onClose={() => setChatMenu(null)}
            onAction={a => p.onChatAction?.(a)} isArchived={p.chatMenu?.isArchived} isPrivateChat={p.chatMenu?.isPrivateChat} allowArchive={p.chatMenu?.allowArchive}
            customizeActions={d => {
                const rows = d.filter(r => CHAT_PANEL_IDS.includes(r.id as ChatPanelId) ? hasChatPanel(p.panels, r.id) : Boolean(p.onChatAction))
                    .map(r => CHAT_PANEL_IDS.includes(r.id as ChatPanelId) ? { ...r, onSelect: () => p.panels?.onOpenChange(r.id as ChatPanelId) } : r);
                return p.chatMenuItems ? resolveChatMenuItems(rows, p.chatMenuItems) : rows;
            }} />}
        <ChatWindowPanelDialogs panels={p.panels} />
        {textMenu && <TextSelectionPopover selectionMenu={textMenu} readOnly={readOnly || !p.onReplySelection}
            onReply={r => p.onReplySelection?.(r)} onClose={() => setTextMenu(null)}
            customizeActions={d => {
                const rows = p.onHighlightSelection && !readOnly ? [...d, { id: 'highlight', label: 'Highlight', icon: Lucide.Highlighter,
                    onSelect: () => { p.onHighlightSelection?.(textMenu.text, textMenu.messageIndex); window.getSelection()?.removeAllRanges(); } }] : d;
                return p.selectionMenuItems ? resolveChatMenuItems(rows, p.selectionMenuItems, textMenu.text, textMenu.messageIndex) : rows;
            }} />}
        {markMenu && <div data-highlight-menu data-ui-menu role="menu" className="fixed z-overlay -translate-x-1/2 -translate-y-full rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/95 backdrop-blur-xl p-xs shadow-[var(--shadow-overlay)] select-none"
            style={{ left: markMenu.x, top: markMenu.y }}>
            <Button variant="ghost" size="sm" role="menuitem" className="gap-xs" onClick={() => { p.onRemoveHighlight?.(markMenu.text, markMenu.messageIndex); setMarkMenu(null); }}>
                <Lucide.Eraser size={14} /> Remove highlight
            </Button>
        </div>}
    </>;
    const selectionBar = showSelectionBar && selecting ? <ChatMessageSelectionBar selectedIndices={selected} messages={messages}
        readOnly={readOnly || !p.onDeleteMessages} onClear={() => { setSelecting(false); setSelected([]); }}
        onDeleteIndices={indices => p.onDeleteMessages?.(indices)} /> : undefined;

    return { rowHandlers, onListContextMenu, menus, selectionBar, selecting, setSelecting, onHighlightClick };
}
