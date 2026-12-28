import { useChatStore } from '../../../store/chat/useChatStore';
import { useProjectStore } from '../../../store/workspace/useProjectStore';

let draftWidget: string | undefined;
/** The next new chat belongs to this website widget. It is part of the first save: added later, a save already under way would wipe it. */
export const setDraftWidget = (id: string | undefined) => { draftWidget = id; };

let draftSection: string | undefined;
/** The next new chat is started in this App section (`agents`), saved the same way */
export const setDraftSection = (section: string | undefined) => { draftSection = section; };

/** Creates the chat of the open draft (its organisation, else its project or the open workspace's) and opens it. */
export function createDraftChat(incognito = false): Promise<string> {
    const store = useChatStore.getState(), ide = useProjectStore.getState();
    const orgId = incognito ? undefined : store.draftOrgId;
    const engineProjectId = incognito || orgId ? undefined : store.draftProjectId
        ?? (ide.isWorkspaceOpen ? ide.getActiveProject()?.engineProjectId : undefined);
    return store.createNewSession(undefined, { incognito, engineProjectId, orgId, widget: draftWidget, section: draftSection });
}
