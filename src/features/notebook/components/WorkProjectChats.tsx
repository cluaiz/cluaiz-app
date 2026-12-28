import { useEffect, useMemo } from 'react';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { useChatStore } from '../../../store/chat/useChatStore';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { useArtifactsOffered } from '../../../store/library/useArtifactItems';
import { artifactsLook } from '../../library/homeArtifacts';
import { openWorkRoute, type WorkRoute } from '../workNavigation';
import { DiskFolder } from '../disk/DiskFolder';
import type { DiskEntry } from '../disk/diskApi';

export function WorkProjectChatContent({ projectId, chatId, root, base, projectName, route }: {
    projectId: string;
    chatId: string | null;
    root?: string;
    /** The project's own folder in the workspace, where the Engine keeps its artifacts */
    base?: string;
    projectName: string;
    route: WorkRoute;
}) {
    const { activeSessionId, draftProjectId, isHydrated, historyError } = useChatStore();
    const belongs = useChatStore(state => {
        const chat = chatId ? state.sessions[chatId] : undefined;
        return chatId === null || (chat?.engineProjectId === projectId && !chat.isIncognito);
    });
    const artifacts = useArtifactsOffered(), { viewId } = route;
    const look = useMemo(() => artifacts && base ? artifactsLook(base, projectId, () => openWorkRoute({ viewId, projectId, area: 'artifacts' })) : undefined, [artifacts, base, projectId, viewId]);
    useEffect(() => {
        if (!isHydrated || historyError || !belongs) return;
        const state = useChatStore.getState();
        if (state.activeSessionId !== chatId || (chatId === null && state.draftProjectId !== projectId)) {
            void state.switchSession(chatId, false, projectId);
        }
    }, [activeSessionId, belongs, chatId, draftProjectId, historyError, isHydrated, projectId]);

    useEffect(() => () => {
        if (useChatStore.getState().draftProjectId === projectId) useChatStore.setState({ draftProjectId: undefined });
    }, [projectId]);

    if (historyError) return <p role="alert" className="p-lg text-base">Could not load this chat.</p>;
    if (isHydrated && !belongs) return <p role="status" className="p-lg text-base">This chat is unavailable in this project.</p>;
    if (!isHydrated || activeSessionId !== chatId || (chatId === null && draftProjectId !== projectId)) {
        return <PageSkeleton variant="chat" label="Opening chat" />;
    }
    const addToChat = (entry: Pick<DiskEntry, 'path' | 'name' | 'isFolder'>) => {
        document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: entry }));
    };
    return <ChatWorkspace projectChat projectRoot={root} projectFiles={
        root ? <DiskFolder root={root} rootName={projectName} route={route} look={look} onAddToChat={addToChat} /> : undefined
    } />;
}
