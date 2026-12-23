import { createContext, useContext } from 'react';
import { useAgentsHome } from '../../../store/workspace/useAgentsHome';

/** The home of the automation editor a part is drawn in: a project id, or null for Personal (`FlowStudio` sets it). */
export const EditorHome = createContext<string | null | undefined>(undefined);

/** The editor's home, so a picker never reads or writes another project's id; outside an editor, the home chosen now */
export function useEditorHome(): string | null {
    const editor = useContext(EditorHome);
    const chosen = useAgentsHome(state => state.home);
    return editor === undefined ? chosen : editor;
}
