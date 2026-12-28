import { create } from 'zustand';
import { releaseFeatures } from '../../../core/releaseFeatures';
import { pushViewRoute } from '../../../core/router';
import { flowsApi } from '../../../api/engine/automation';
import { projectsApi } from '../../../api/engine/projects/projects.api';
import type { ChatSession } from '../../../store/chat/types';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { createSideChat, showSidebar } from '../../chat/origins/sideChat';
import { writePlace } from '../automationRoute';

/** The mark of a chat started in the Agents section */
export const AGENTS_SECTION = 'agents';
export type AgentsSide = 'menu' | 'chat';

/** What the section's sidebar shows, and how often a chat was opened here from outside (the open section reads the address again) */
export const useAgentsSide = create<{ side: AgentsSide; arrived: number }>(() => {
    const params = typeof window === 'undefined' ? null : new URL(window.location.href);
    // `s=chat` was the page "New chat" before the sidebar had its Chat tab
    const chat = params?.pathname.startsWith('/automation') && (params.searchParams.get('c') || params.searchParams.get('s') === 'chat');
    return { side: chat ? 'chat' : 'menu', arrived: 0 };
});
export const setAgentsSide = (side: AgentsSide) => useAgentsSide.setState({ side });
export const agentsChat = createSideChat('/automation', () => setAgentsSide('chat'));

/** Asks before unsaved changes of the open automation are lost; the section sets it while it is on screen */
export const leaveEditor: { ask: () => boolean } = { ask: () => true };

/** A chat started in this section, or one an automation's step keeps (the Engine writes its name into the record) */
export const isAgentsChat = (chat: ChatSession) => chat.section === AGENTS_SECTION || Boolean(chat.automation);

/** Opens a chat in the section, beside its automation when its record names one. False when that automation or its project is gone. */
async function open(chat: ChatSession, replace: boolean): Promise<boolean> {
    const home = chat.engineProjectId ?? null;
    if (chat.automation) await flowsApi.get({ name: chat.automation }, undefined, home);
    else if (home && !(await projectsApi.list()).projects.some(project => project.id === home)) return false;
    // `openChat` has asked; Back to a chat of this section has not
    if (replace && !leaveEditor.ask()) return true;
    const inside = window.location.pathname.startsWith('/automation');
    pushViewRoute('automation', replace);
    writePlace({ section: 'workflows', flow: chat.automation ?? null, home, all: false, filters: {} }, replace || !inside);
    agentsChat.show(chat.id);
    useLayoutStore.getState().setActiveView('automation');
    useAgentsSide.setState(state => ({ arrived: state.arrived + 1 }));
    showSidebar();
    return true;
}

/** The section among the places chats come from; none in a release without it */
export const agentsChats = releaseFeatures.automation ? { id: 'automation', name: 'Automation', owns: isAgentsChat, open } : undefined;
