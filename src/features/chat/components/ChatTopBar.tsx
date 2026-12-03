import { useRef, useState } from 'react';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { Button } from '../../../components/ui/Button';
import { ActionDropdown, ActionDropdownItem } from '../../../components/ui/dropdown/ActionDropdown';
import { useChatStore } from '../../../store/chat/useChatStore';
import { downloadFile } from '../../workspace/utils/zipExport';
import { chatFileName, chatToJson, chatToMarkdown } from '../utils/chatExport';
import { ChatSearchBar } from './ChatSearchBar';
import { StorageRulePanel } from '../../settings/ChatStorageSettings';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { UnloadModelButton } from './UnloadModelButton';
const { Archive, ArchiveRestore, CheckSquare, FileCode, FileText, MoreHorizontal, Search, Trash2 } = AnimatedIcons;

/** The chat input puts its model picker here (a portal), so the input keeps only what is typed */
export const CHAT_MODEL_SLOT = 'chat-model-slot';

/** The chat's top bar: the model on the left; on the right search with filters, and the chat's menu (select, export, archive, delete) */
export function ChatTopBar({ onSelectMessages, projectPane }: { onSelectMessages(): void; projectPane?: { open: boolean; toggle(): void } }) {
    const chatId = useChatStore(s => s.activeSessionId);
    const session = useChatStore(s => (s.activeSessionId ? s.sessions[s.activeSessionId] : undefined));
    const updateSession = useChatStore(s => s.updateSession), deleteSession = useChatStore(s => s.deleteSession), switchSession = useChatStore(s => s.switchSession);
    const [menu, setMenu] = useState(false), [searching, setSearching] = useState(false);
    const [storageChatId, setStorageChatId] = useState<string | null>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const hasMessages = Boolean(session?.messages.length);
    const act = (run: () => void) => () => { setMenu(false); run(); };

    // The same gap on both sides; the private-chat lock shows only in an empty chat, where this menu does not
    return <div className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-2 px-2 @lg/chat:px-4">
        <div className="flex min-w-0 items-center">
            <div id={CHAT_MODEL_SLOT} className="flex min-w-0 items-center" />
            <UnloadModelButton />
        </div>
        <div className="relative flex shrink-0 items-center gap-1">
            {projectPane && <Button variant="ghost" size="icon" title={projectPane.open ? 'Hide project sidebar' : 'Show project sidebar'} aria-label="Project sidebar" aria-expanded={projectPane.open} onClick={projectPane.toggle}>
                {projectPane.open ? <AnimatedIcons.PanelRightClose size={18} /> : <AnimatedIcons.PanelRight size={18} />}
            </Button>}
            {chatId && session && hasMessages && <>
            {searching && <ChatSearchBar key={chatId} messages={session.messages} onClose={() => setSearching(false)} />}
            <Button ref={trigger} variant="ghost" size="icon" aria-label="Chat menu" aria-expanded={menu} onClick={() => setMenu(!menu)}>
                <MoreHorizontal size={18} />
            </Button>
            <ActionDropdown isOpen={menu} onClose={() => setMenu(false)} floating triggerRef={trigger} className="w-56">
                <ActionDropdownItem icon={<Search size={14} />} onClick={act(() => setSearching(true))}>Search</ActionDropdownItem>
                <ActionDropdownItem icon={<CheckSquare size={14} />} onClick={act(onSelectMessages)}>Select messages</ActionDropdownItem>
                <div className="my-1 h-px bg-[var(--border-color)]/60" />
                <ActionDropdownItem icon={<FileText size={14} />} onClick={act(() => downloadFile(chatFileName(session, 'md'), chatToMarkdown(session), 'text/markdown;charset=utf-8'))}>Export as Markdown</ActionDropdownItem>
                <ActionDropdownItem icon={<FileCode size={14} />} onClick={act(() => downloadFile(chatFileName(session, 'json'), chatToJson(session), 'application/json;charset=utf-8'))}>Export as JSON</ActionDropdownItem>
                <div className="my-1 h-px bg-[var(--border-color)]/60" />
                <ActionDropdownItem icon={session.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                    onClick={act(() => updateSession(chatId, chat => ({ ...chat, archived: !chat.archived, archivedAt: chat.archived ? undefined : Date.now() })))}>
                    {session.archived ? 'Unarchive' : 'Archive'}
                </ActionDropdownItem>
                {!session.isIncognito && <ActionDropdownItem icon={<AnimatedIcons.HardDrive size={14} />}
                    onClick={act(() => setStorageChatId(chatId))}>Storage rule</ActionDropdownItem>}
                <ActionDropdownItem danger icon={<Trash2 size={14} />} onClick={act(async () => {
                    if (!window.confirm(`Delete "${session.title || 'this chat'}"? This cannot be undone.`)) return;
                    if (await deleteSession(chatId)) await switchSession(null);
                })}>Delete chat</ActionDropdownItem>
            </ActionDropdown>
            </>}
        </div>
        {storageChatId === chatId && storageChatId && <Dialog open onOpenChange={(open) => { if (!open) setStorageChatId(null); }}>
            <DialogContent>
                <DialogHeader><DialogTitle>Chat storage rule</DialogTitle></DialogHeader>
                <StorageRulePanel level="session" id={storageChatId} />
            </DialogContent>
        </Dialog>}
    </div>;
}
