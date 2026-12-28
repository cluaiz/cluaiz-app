import { create } from 'zustand';
import { Tabs } from '@cluaiz/ui/navigation';
import { setAgentsSide } from '../chat/agentsChats';

export type SidePane = 'nodes' | 'chat';
const SIDE_TABS: { id: SidePane; label: string }[] = [{ id: 'nodes', label: 'Nodes' }, { id: 'chat', label: 'Chat' }];

/** Which pane an open automation shows in the App sidebar (`agentsChats.ts` keeps it for the whole section: a chat that is open stays open beside an automation). The sidebar's heading switches it, so the tabs take the
 * title's row instead of a row of their own */
export const useStudioPane = create<{ open: boolean; pane: SidePane; setPane: (pane: SidePane) => void }>(set => ({
    open: false,
    pane: 'nodes',
    setPane: pane => { set({ pane }); setAgentsSide(pane === 'chat' ? 'chat' : 'menu'); },
}));

/** Nodes | Chat, drawn by the sidebar (and its flyout) in place of the title while an automation is open */
export function StudioPaneTabs() {
    const pane = useStudioPane(state => state.pane);
    const setPane = useStudioPane(state => state.setPane);
    return <Tabs<SidePane> variant="segment" size="sm" aria-label="Sidebar" value={pane} onChange={setPane} items={SIDE_TABS} />;
}
