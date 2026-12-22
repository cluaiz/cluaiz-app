import { useEffect, useState } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import type { ChatWindowComposerHandle, MentionItem } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { slashTarget, useSlashItems, type AgentsHome } from './useSlashItems';

export interface ChatFile { path: string; name: string; isFolder: boolean }
/** Puts a file or folder into the message box of the open chat */
export const addToChat = ({ path, name, isFolder }: ChatFile) =>
    document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: { path, name, isFolder } }));

/**
 * A new chat inside the Agents section, in the chosen home: the App's own chat window (`ChatWorkspace`, as Work's
 * project chats use it). A project's chat runs in that project, so its file tools read and change that project's
 * `.agents/` (AGENTS.md, rules, skills, memory, automations); with no project it works in the default workspace.
 * Beside a file page it starts with `attach` in its message box and stays in its home (no `onHome`).
 */
export function AgentsChat({ projectId, root, homes, onHome, attach, fresh = '' }: {
    projectId?: string; root?: string; homes: AgentsHome[]; onHome?: (home: string | null) => void; attach?: ChatFile; fresh?: string;
}) {
    const hydrated = useChatStore(state => state.isHydrated);
    const [ready, setReady] = useState(false);
    const slashItems = useSlashItems(homes, projectId ?? null, fresh);
    // A fresh draft each time the section opens a chat or the home changes; a sent message makes it a saved chat.
    // The window stays while the home changes, so what is typed in the message box moves along.
    useEffect(() => {
        if (!hydrated) return;
        void useChatStore.getState().switchSession(null, false, projectId).then(() => setReady(true));
        return () => {
            if (projectId && useChatStore.getState().draftProjectId === projectId) useChatStore.setState({ draftProjectId: undefined });
        };
    }, [hydrated, projectId]);
    useEffect(() => {
        if (ready && attach) addToChat(attach);
    }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
    const pick = (item: MentionItem, composer: ChatWindowComposerHandle | null) => {
        const { home, ...file } = slashTarget(item);
        // A chat belongs to one home: before the first message it moves to the picked file's home, later it stays
        const started = useChatStore.getState().activeSessionId !== null;
        composer?.insertPath(file.path, file.isFolder, file.name);
        if (onHome && !started && home !== (projectId ?? null)) onHome(home);
    };

    if (!hydrated || !ready) return <PageSkeleton variant="chat" label="Loading agent chat" />;
    return <ChatWorkspace projectChat={Boolean(projectId)} projectRoot={root} slashItems={slashItems} onSlashPick={pick} />;
}
