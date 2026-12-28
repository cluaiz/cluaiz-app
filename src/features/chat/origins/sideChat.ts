import { useEffect } from 'react';
import { create } from 'zustand';
import { currentViewport } from '../../../core/viewport';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';

/** `undefined`: the list of chats; `null`: a new chat; an id: that chat */
export type OpenSideChat = string | null | undefined;
const PARAM = 'c';

/** Which chat is open in a section's sidebar. The address names it (`c`), so a reload, Back and Forward and a jump from the Chats list find it. */
export function createSideChat(path: string, onShow: () => void) {
    const here = () => typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith(path);
    const named = () => (here() ? new URL(window.location.href).searchParams.get(PARAM) ?? undefined : undefined);
    /** `asked`: a chat to show now, a new object each time, also when the list is already on screen */
    const use = create<{ open: OpenSideChat; asked: { id: string } | null }>(() => ({ open: named(), asked: null }));
    const write = (id: OpenSideChat) => {
        if (!here()) return;
        const url = new URL(window.location.href);
        if (id) url.searchParams.set(PARAM, id); else url.searchParams.delete(PARAM);
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    };
    const show = (id: string) => { use.setState({ open: id, asked: { id } }); onShow(); write(id); };
    if (typeof window !== 'undefined') window.addEventListener('popstate', () => { const id = named(); if (id) show(id); });
    return {
        use, show,
        keep: (open: OpenSideChat) => use.setState({ open }),
        /** Keeps the address right while the section is on screen: the open chat, and none while the menu is shown */
        useAddress: (chat: boolean) => {
            const open = use(state => state.open);
            useEffect(() => write(chat ? open : undefined), [chat, open]);
        },
    };
}

/** Brings the sidebar in sight: on a phone it is a page of its own, on a tablet a drawer */
export function showSidebar(): void {
    const viewport = currentViewport(), layout = useLayoutStore.getState();
    if (viewport === 'phone') layout.setMobilePane('list');
    else if (viewport === 'tablet') layout.setDrawerOpen(true);
    else useLayoutStore.setState({ sidebarOpen: true, sidebarCollapsed: false });
}
