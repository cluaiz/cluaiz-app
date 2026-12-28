import { useCallback, useEffect } from 'react';
import type { ChatWindowComposerHandle, MentionItem } from '@cluaiz/ui/chat';
import type { Home } from '../../../api/engine/automation';
import { useChatStore } from '../../../store/chat/useChatStore';
import type { ChatSession } from '../../../store/chat/types';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { SideChats } from '../../chat/components/SideChats';
import { setDraftSection } from '../../chat/utils/draftChat';
import { AGENTS_SECTION, agentsChat, isAgentsChat } from './agentsChats';
import { slashTarget, useSlashItems, type AgentsHome } from './useSlashItems';

/** Marks the chats that begin here, and tells the project of the open one; a new one gets `draft` */
export function useAgentsDraft(draft: string | undefined): string | undefined {
    useEffect(() => { setDraftSection(AGENTS_SECTION); return () => setDraftSection(undefined); }, []);
    return useChatStore(state => state.activeSessionId ? state.sessions[state.activeSessionId]?.engineProjectId ?? undefined : draft);
}

/**
 * The Chat tab of the section's sidebar: the App's normal chats that were started here or that an automation keeps, of every
 * place. A new one is made in `home`: a project's chat runs in that project, so its file tools read and change that project's
 * `.agents/`; with no project it works in the default workspace.
 */
export function AgentsSidebarChat({ home, homes, onHome, onPick }: { home: Home; homes: AgentsHome[]; onHome: (home: Home) => void; onPick: (chat: ChatSession) => void }) {
    const open = agentsChat.use(state => state.open), asked = agentsChat.use(state => state.asked);
    const names = homes.map(place => `${place.id}|${place.name}`).join('\n');
    const placeOf = useCallback((chat: ChatSession) => homes.find(place => place.id === (chat.engineProjectId ?? null))?.name ?? 'A project that is not here', [names]); // eslint-disable-line react-hooks/exhaustive-deps
    return <SideChats projectId={home ?? undefined} belongs={isAgentsChat} placeOf={placeOf} listFirst start={open} asked={asked} onOpen={agentsChat.keep}
        onPick={id => { const chat = useChatStore.getState().sessions[id]; if (chat) onPick(chat); }}>
        <AgentsChat home={home} homes={homes} onHome={onHome} />
    </SideChats>;
}

function AgentsChat({ home, homes, onHome }: { home: Home; homes: AgentsHome[]; onHome: (home: Home) => void }) {
    const projectId = useAgentsDraft(home ?? undefined);
    const slashItems = useSlashItems(homes, projectId ?? null, '');
    const pick = (item: MentionItem, composer: ChatWindowComposerHandle | null) => {
        const { home: to, ...file } = slashTarget(item);
        // A chat belongs to one place: before the first message it moves to the picked file's place, later it stays
        const started = useChatStore.getState().activeSessionId !== null;
        composer?.insertPath(file.path, file.isFolder, file.name);
        if (!started && to !== (projectId ?? null)) onHome(to);
    };
    return <ChatWorkspace projectChat={Boolean(projectId)} projectRoot={homes.find(place => place.id === (projectId ?? null))?.bases[0]} slashItems={slashItems} onSlashPick={pick} />;
}
