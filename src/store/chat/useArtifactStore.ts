import { create } from 'zustand';
import { laterArtifact, type ChatArtifact } from '@cluaiz/ui/chat';
import { useBrowserStore } from '../../features/browser/useBrowserStore';
import { useProjectStore } from '../workspace/useProjectStore';
import { useLayoutStore } from '../ui/useLayoutStore';

export interface OpenArtifact {
    /** The block it was opened from: its message and line */
    id: string;
    chatId: string;
    artifact: ChatArtifact;
    writing: boolean;
}

interface ArtifactState {
    /** The page, drawing or document beside its chat; other chats do not show it. Not saved: the answer holds it. */
    open: OpenArtifact | null;
    show: (next: OpenArtifact) => void;
    /** Newer text of the open one */
    grow: (id: string, artifact: ChatArtifact, writing: boolean) => void;
    /** Its card is gone, for whatever reason: the open one ends with the last text of the block. A new card goes on from there. */
    rest: (id: string, language: string, text: string) => void;
    close: () => void;
}

/** The browser stood in the pane before; it comes back when the artifact closes */
let browserWaits = false;

let watching = false;
/** The pane shows what was opened last: a web page or a file that opens now takes it over. Started by the first
 *  artifact, because these stores are still being made when this file is read. */
function watchPane() {
    if (watching) return;
    watching = true;
    const giveWay = () => { browserWaits = false; if (useArtifactStore.getState().open) useArtifactStore.setState({ open: null }); };
    useBrowserStore.subscribe((now, before) => { if (now.standaloneOpen && !before.standaloneOpen) giveWay(); });
    type Projects = ReturnType<typeof useProjectStore.getState>;
    const file = (state: Projects) => state.isWorkspaceOpen ? `${state.activeProjectId}/${state.projects[state.activeProjectId ?? '']?.activeFilePath}` : null;
    useProjectStore.subscribe((now, before) => { if (file(now) && file(now) !== file(before)) giveWay(); });
}

export const useArtifactStore = create<ArtifactState>((set, get) => ({
    open: null,
    show: next => {
        watchPane();
        const browser = useBrowserStore.getState();
        browserWaits ||= browser.standaloneOpen;
        browser.dismissStandalone();
        set({ open: next });
    },
    grow: (id, artifact, writing) => {
        const { open } = get();
        if (open?.id === id && (open.artifact !== artifact || open.writing !== writing)) set({ open: { ...open, artifact, writing } });
    },
    rest: (id, language, text) => {
        const { open } = get();
        if (open?.id !== id || !open.writing) return;
        const last = laterArtifact(language, text, open.artifact);
        set({ open: { ...open, artifact: last && last !== 'unknown' ? last : open.artifact, writing: false } });
    },
    close: () => {
        if (!get().open) return;
        set({ open: null });
        useLayoutStore.getState().setWorkspaceMaximized(false);
        const again = browserWaits && useBrowserStore.getState().tabs.length > 0;
        browserWaits = false;
        if (again) useBrowserStore.setState({ standaloneOpen: true });
    },
}));
