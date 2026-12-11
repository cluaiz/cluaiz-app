import { pushChatRoute } from '../../core/router';
import { useChatStore } from '../../store/chat/useChatStore';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { useProjectStore } from '../../store/workspace/useProjectStore';

export async function openProjectIde(projectId: string, chat: { sessionId?: string; reuseProjectChat?: boolean } = {}): Promise<void> {
    await useProjectStore.getState().openEngineProject(projectId);
    const chats = useChatStore.getState();
    const current = chats.activeSessionId;
    const reuse = chat.reuseProjectChat && current && chats.sessions[current]?.engineProjectId === projectId;
    const target = chat.sessionId ?? (reuse ? current : null);
    if (!target || target !== useChatStore.getState().activeSessionId) {
        await chats.switchSession(target, false, projectId);
    }

    const layout = useLayoutStore.getState();
    if (layout.splitPaneWidth === 100) layout.setSplitPaneWidth(50);
    layout.setActiveView('chat');
    showPage();
    pushChatRoute(target);
}
