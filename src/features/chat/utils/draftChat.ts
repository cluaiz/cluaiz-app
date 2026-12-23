import { useChatStore } from '../../../store/chat/useChatStore';
import { useProjectStore } from '../../../store/workspace/useProjectStore';

/** Creates the chat of the open draft (its organisation, else its project or the open workspace's) and opens it. */
export function createDraftChat(incognito = false): Promise<string> {
    const store = useChatStore.getState(), ide = useProjectStore.getState();
    const orgId = incognito ? undefined : store.draftOrgId;
    const engineProjectId = incognito || orgId ? undefined : store.draftProjectId
        ?? (ide.isWorkspaceOpen ? ide.getActiveProject()?.engineProjectId : undefined);
    return store.createNewSession(undefined, { incognito, engineProjectId, orgId });
}
