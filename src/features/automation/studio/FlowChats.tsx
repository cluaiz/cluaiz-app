import { useCallback, useEffect } from 'react';
import { agentsChat, homeOfSession, isAgentsChat } from '../chat/agentsChats';
import { useAgentsDraft } from '../chat/AgentsChat';
import type { FlowRun } from '../../../api/engine/automation';
import { useCallers } from '../chat/keptChats';
import type { ChatSession } from '../../../store/chat/types';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { SideChats } from '../../chat/components/SideChats';

/** What "Ask the chat" hands over: a card of text (a step and its file) for the message box */
export interface ChatContext { name: string; text: string }

/**
 * The Chat tab beside the nodes in the editor's sidebar: the chats of the Agents section and those that started a run of this
 * automation, never an ordinary chat of the place. "Ask the chat" on a card opens a chat here and puts the card into its
 * message box. The chats this automation's ask and agent steps keep (`session`; the Engine marks them with the automation)
 * are picked out as "This automation".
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
    const own = useCallback((chat: ChatSession) => Boolean(automation) && chat.automation === automation && homeOfSession(chat.engineProjectId) === (projectId ?? null) || callers.has(chat.id), [automation, projectId, callers]);
    const belongs = useCallback((chat: ChatSession) => isAgentsChat(chat) || callers.has(chat.id), [callers]);
    const relation = useCallback((chat: ChatSession) => callers.has(chat.id) ? 'Started a run of this automation' : automation && own(chat) ? 'Kept by a step of this automation' : '', [callers, automation, own]);
    // The chat that is open in the section stays open beside the automation
    const open = agentsChat.use(state => state.open), asked = agentsChat.use(state => state.asked);
    return <SideChats placeOf={relation} start={open} asked={asked} onOpen={agentsChat.keep} projectId={projectId} belongs={belongs} own={own} ownLabel="This automation" allLabel="All" empty="A chat shows here when you start it here, or when an automation keeps one." wanted={context !== null}>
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
