import { useCallback, useEffect } from 'react';
import type { ChatSession } from '../../../store/chat/types';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { SideChats } from '../../chat/components/SideChats';

/** What "Ask the chat" hands over: a card of text (a step and its file) for the message box */
export interface ChatContext { name: string; text: string }

/**
 * The Chat tab beside the nodes in the editor's sidebar: this home's chats (the project's, or Personal ones). With one
 * chat or none it opens straight into it. "Ask the chat" on a card opens a chat here and puts the card into its message
 * box. The chats this automation's ask and agent steps keep (`session`; the Engine marks them with the automation) are
 * the same chats, picked out by a filter.
 */
export function FlowChats({ projectId, root, automation, context, onContextTaken }: {
    projectId?: string; root?: string;
    /** The open automation's name: its steps' chats carry it (`app.automation`) */
    automation?: string;
    context: ChatContext | null; onContextTaken: () => void;
}) {
    const belongs = useCallback((chat: ChatSession) => (chat.engineProjectId ?? undefined) === projectId, [projectId]);
    const own = useCallback((chat: ChatSession) => chat.automation === automation, [automation]);
    return <SideChats projectId={projectId} belongs={belongs} own={automation ? own : undefined} ownLabel="This automation" wanted={context !== null}>
        <FlowChat projectId={projectId} root={root} context={context} onContextTaken={onContextTaken} />
    </SideChats>;
}

function FlowChat({ projectId, root, context, onContextTaken }: { projectId?: string; root?: string; context: ChatContext | null; onContextTaken: () => void }) {
    // The window's message box listens for cards once drawn (its effects ran before this one)
    useEffect(() => {
        if (!context) return;
        document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: context }));
        onContextTaken();
    }, [context, onContextTaken]);
    return <ChatWorkspace projectChat={Boolean(projectId)} projectRoot={root} />;
}
