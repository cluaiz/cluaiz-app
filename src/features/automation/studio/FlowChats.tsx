import { useCallback, useEffect } from 'react';
import { agentsChat, homeOfSession } from '../chat/agentsChats';
import { useAgentsDraft } from '../chat/AgentsChat';
import type { FlowRun } from '../../../api/engine/automation';
import { useCallers } from '../chat/keptChats';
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
export function FlowChats({ projectId, rootOf, automation, runs, context, onContextTaken }: {
    projectId?: string; /** The folder a place's chats work in */ rootOf: (projectId?: string) => string | undefined;
    /** The open automation's name: its steps' chats carry it (`app.automation`) */
    automation?: string;
    /** Its runs: those a chat started name that chat */
    runs: FlowRun[];
    context: ChatContext | null; onContextTaken: () => void;
}) {
    const callers = useCallers(runs);
    const own = useCallback((chat: ChatSession) => chat.automation === automation && homeOfSession(chat.engineProjectId) === (projectId ?? null) || callers.has(chat.id), [automation, projectId, callers]);
    const belongs = useCallback((chat: ChatSession) => homeOfSession(chat.engineProjectId) === (projectId ?? null) || callers.has(chat.id), [projectId, callers]);
    const relation = useCallback((chat: ChatSession) => callers.has(chat.id) ? 'Started a run of this automation' : automation && own(chat) ? 'Kept by a step of this automation' : '', [callers, automation, own]);
    // The chat that is open in the section stays open beside the automation
    const open = agentsChat.use(state => state.open), asked = agentsChat.use(state => state.asked);
    return <SideChats placeOf={relation} start={open} asked={asked} onOpen={agentsChat.keep} projectId={projectId} belongs={belongs} own={automation ? own : undefined} ownLabel="This automation" wanted={context !== null}>
        <FlowChat projectId={projectId} rootOf={rootOf} context={context} onContextTaken={onContextTaken} />
    </SideChats>;
}

function FlowChat({ projectId, rootOf, context, onContextTaken }: { projectId?: string; rootOf: (projectId?: string) => string | undefined; context: ChatContext | null; onContextTaken: () => void }) {
    const project = useAgentsDraft(projectId);
    // The window's message box listens for cards once drawn (its effects ran before this one)
    useEffect(() => {
        if (!context) return;
        document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: context }));
        onContextTaken();
    }, [context, onContextTaken]);
    return <ChatWorkspace projectChat={Boolean(project)} projectRoot={rootOf(project)} />;
}
