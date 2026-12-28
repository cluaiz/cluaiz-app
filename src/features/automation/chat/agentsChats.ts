import { create } from 'zustand';
import { releaseFeatures } from '../../../core/releaseFeatures';
import { pushViewRoute } from '../../../core/router';
import { flowsApi, type Home } from '../../../api/engine/automation';
import { projectsApi } from '../../../api/engine/projects/projects.api';
import type { ChatSession } from '../../../store/chat/types';
import { showPage, useLayoutStore } from '../../../store/ui/useLayoutStore';
import { createSideChat, showSidebar } from '../../chat/origins/sideChat';
import { writePlace, type AutomationPlace } from '../automationRoute';
import type { AutomationHistory } from './histories';

/** The mark of a chat started in the Agents section */
export const AGENTS_SECTION = 'agents';
export type AgentsSide = 'menu' | 'chat';

/** What the section's sidebar shows, and how often a chat was opened here from outside (the open section reads the address again) */
export const useAgentsSide = create<{ side: AgentsSide; arrived: number; /** The automation to open with its list of runs, `<home>/<name>` */ runsOf: string | null }>(() => {
    const params = typeof window === 'undefined' ? null : new URL(window.location.href);
    // `s=chat` was the page "New chat" before the sidebar had its Chat tab
    const chat = params?.pathname.startsWith('/automation') && (params.searchParams.get('c') || params.searchParams.get('s') === 'chat');
    return { side: chat ? 'chat' : 'menu', arrived: 0, runsOf: null };
});
export const setAgentsSide = (side: AgentsSide) => useAgentsSide.setState({ side });
export const agentsChat = createSideChat('/automation', () => setAgentsSide('chat'));

/** Asks before unsaved changes of the open automation are lost; the section sets it while it is on screen */
export const leaveEditor: { ask: () => boolean } = { ask: () => true };

/** The home a session of the Engine belongs to. `folder_…` is a folder that is no project: the default workspace of Personal */
export const homeOfSession = (projectId?: string | null): Home => !projectId || projectId.startsWith('folder_') ? null : projectId;

/** A chat started in this section, or one an automation's step keeps (the Engine writes its name into the record) */
export const isAgentsChat = (chat: ChatSession) => chat.section === AGENTS_SECTION || Boolean(chat.automation) || Boolean(chat.parent?.startsWith('auto_'));

/** Opens a chat in the section, beside its automation when its record names one. False when that automation or its project is gone. */
async function open(chat: ChatSession, replace: boolean): Promise<boolean> {
    const home = homeOfSession(chat.engineProjectId);
    if (chat.automation) await flowsApi.get({ name: chat.automation }, undefined, home);
    else if (home && !(await projectsApi.list()).projects.some(project => project.id === home)) return false;
    // `openChat` has asked; Back to a chat of this section has not
    if (replace && !leaveEditor.ask()) return true;
    goTo({ section: 'workflows', flow: chat.automation ?? null, home, all: false, filters: {} }, replace);
    agentsChat.show(chat.id);
    showSidebar();
    return true;
}

/** Puts a place of the section on screen, also while the section is already open */
function goTo(place: AutomationPlace, replace = false) {
    const inside = window.location.pathname.startsWith('/automation');
    pushViewRoute('automation', replace);
    writePlace(place, replace || !inside);
    useLayoutStore.getState().setActiveView('automation');
    useAgentsSide.setState(state => ({ arrived: state.arrived + 1 }));
}

/** Opens an automation with its runs. When its file or its project is gone, the list of its runs, which the Engine keeps */
export async function openHistory({ name, home }: Pick<AutomationHistory, 'name' | 'home'>): Promise<void> {
    if (!leaveEditor.ask()) return;
    const there = await flowsApi.get({ name }, undefined, home).then(() => true, () => false);
    if (there) useAgentsSide.setState({ runsOf: `${home ?? ''}/${name}` });
    // A project that is gone cannot be asked for its runs: then the name alone finds them
    const at = home === null ? 'personal' : there || await projectsApi.list().then(({ projects }) => projects.some(project => project.id === home), () => true) ? home : 'any';
    goTo(there ? { section: 'workflows', flow: name, home, all: false, filters: {} } : { section: 'runs', flow: null, home: null, all: true, filters: { auto: `${at}:${name}` } });
    showPage();
}

/** The section among the places chats come from; none in a release without it */
export const agentsChats = releaseFeatures.automation ? { id: 'automation', name: 'Automation', owns: isAgentsChat, open } : undefined;
