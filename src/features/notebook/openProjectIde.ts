import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { CODE_WORKSPACE_ENABLED } from '../../store/workspace/useProjectStore';

export const codeEvent = 'cluaiz:code-route';

export function openCode(project?: string, chat?: string, replace = false) {
    if (!CODE_WORKSPACE_ENABLED) return;
    const url = new URL('/code', window.location.origin);
    if (project) url.searchParams.set('codeProject', project);
    if (chat) url.searchParams.set('codeChat', chat);
    if (url.href !== window.location.href) {
        window.history[replace ? 'replaceState' : 'pushState']({ view: 'code' }, '', url);
    }
    useLayoutStore.getState().setActiveView('code');
    showPage();
    window.dispatchEvent(new Event(codeEvent));
}

export async function openProjectIde(projectId: string, chat: { sessionId?: string; reuseProjectChat?: boolean } = {}) {
    openCode(projectId, chat.sessionId);
}
