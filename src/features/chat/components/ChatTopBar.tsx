import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, CheckSquare, FileCode, FileText, Search, Trash2 } from '@cluaiz/ui/icon';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { ChatWindowHeader, type ChatWindowMenuItem } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useProfileAccess } from '../../profile/ProfileAccessState';
import { isEngineOwner } from '../../../api/engine/profile/profile.api';
import { downloadFile } from '../../workspace/utils/zipExport';
import { chatFileName, chatToJson, chatToMarkdown } from '../utils/chatExport';
import { ChatSearchBar } from './ChatSearchBar';
import { StorageRulePanel } from '../../settings/ChatStorageSettings';
import { Dialog } from '@cluaiz/ui/overlay';
import { UnloadModelButton } from './UnloadModelButton';
import { SidebarToggleIcon } from '../../../components/layout/SidebarToggleIcon';

/** The chat input puts its model picker here (a portal), so the input keeps only what is typed */
export const CHAT_MODEL_SLOT = 'chat-model-slot';

/** The chat's top bar: the model on the left; on the right search with filters, and the chat's menu (select, export, archive, delete) */
export function ChatTopBar({ onSelectMessages, projectPane, projectChat, readOnly }: {
    onSelectMessages(): void;
    projectPane?: { open: boolean; side?: 'left' | 'right'; toggle(): void };
    projectChat?: boolean;
    readOnly?: boolean;
}) {
    const chatId = useChatStore(s => s.activeSessionId);
    const session = useChatStore(s => (s.activeSessionId ? s.sessions[s.activeSessionId] : undefined));
    const updateSession = useChatStore(s => s.updateSession), deleteSession = useChatStore(s => s.deleteSession), switchSession = useChatStore(s => s.switchSession);
    const [menu, setMenu] = useState(false), [searching, setSearching] = useState(false);
    const [storageChatId, setStorageChatId] = useState<string | null>(null);
    const canManageStorage = useProfileAccess(state => isEngineOwner(state.identity?.user.id));
    const hasMessages = Boolean(session?.messages.length);

    useEffect(() => {
        if (!chatId || !hasMessages) return;
        const findInChat = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing || !event.ctrlKey ||
                event.metaKey || event.altKey || event.shiftKey || event.key.toLowerCase() !== 'f' ||
                useLayoutStore.getState().settingsOpen) return;
            const target = event.composedPath()[0];
            if (target instanceof Element && target.closest('.monaco-editor')) return;

            event.preventDefault();
            event.stopPropagation();
            if (event.repeat) return;
            setMenu(false);
            setSearching(open => !open);
        };
        window.addEventListener('keydown', findInChat, true);
        return () => window.removeEventListener('keydown', findInChat, true);
    }, [chatId, hasMessages]);

    const items: ChatWindowMenuItem[] = !session ? [] : [
        { id: 'search', label: 'Search', icon: <Search size={14} />, onSelect: () => setSearching(true) },
        { id: 'select', label: 'Select messages', icon: <CheckSquare size={14} />, onSelect: onSelectMessages },
        { separator: true },
        { id: 'md', label: 'Export as Markdown', icon: <FileText size={14} />, onSelect: () => downloadFile(chatFileName(session, 'md'), chatToMarkdown(session), 'text/markdown;charset=utf-8') },
        { id: 'json', label: 'Export as JSON', icon: <FileCode size={14} />, onSelect: () => downloadFile(chatFileName(session, 'json'), chatToJson(session), 'application/json;charset=utf-8') },
        { separator: true },
        ...(!readOnly && !projectChat ? [{ id: 'archive', label: session.archived ? 'Unarchive' : 'Archive', icon: session.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />,
            onSelect: () => updateSession(chatId!, chat => ({ ...chat, archived: !chat.archived, archivedAt: chat.archived ? undefined : Date.now() })) }] : []),
        ...(canManageStorage && !readOnly && !session.isIncognito ? [{ id: 'storage', label: 'Keep this chat on this computer only', icon: <Icons.HardDrive size={14} />,
            onSelect: () => setStorageChatId(chatId) }] : []),
        ...(!readOnly && !projectChat ? [{ id: 'delete', danger: true, label: 'Delete chat', icon: <Trash2 size={14} />, onSelect: async () => {
            if (!window.confirm(`Delete "${session.title || 'this chat'}"? This cannot be undone.`)) return;
            if (await deleteSession(chatId!)) await switchSession(null);
        } }] : []),
    ];
    const ready = Boolean(chatId && session && hasMessages);

    // The header is @cluaiz/ui ChatWindowHeader; this file only fills it from the stores
    return <>
        <ChatWindowHeader modelSlotId={CHAT_MODEL_SLOT} start={<UnloadModelButton />}
            searchOpen={ready && searching} search={ready && session && <ChatSearchBar key={chatId} messages={session.messages} onClose={() => setSearching(false)} />}
            showMenu={ready} menuItems={items} menuOpen={menu} onMenuOpenChange={setMenu}
            end={projectPane && <Button variant="ghost" size="icon" title={projectPane.open ? 'Hide project files' : 'Show project files'} aria-label="Toggle project files" aria-expanded={projectPane.open} onClick={projectPane.toggle}>
                <SidebarToggleIcon side={projectPane.side ?? 'right'} open={projectPane.open} size={18} />
            </Button>} />
        {canManageStorage && storageChatId === chatId && storageChatId && <Dialog open onClose={() => setStorageChatId(null)} size="md" title="Chat storage rule">
            <StorageRulePanel level="session" id={storageChatId} />
        </Dialog>}
    </>;
}
