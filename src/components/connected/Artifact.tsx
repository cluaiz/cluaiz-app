import React, { createContext, lazy, Suspense, useContext, useEffect, useId, useRef, useState } from 'react';
import { ChatArtifactCard, ChatArtifactView, type ChatArtifact } from '@cluaiz/ui/chat';
import { Dialog } from '@cluaiz/ui/overlay';
import { nativeApi } from '../../api/app/native';
import { useArtifactStore } from '../../store/chat/useArtifactStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { MarkdownRenderer } from './MarkdownRenderer';

const CodeEditor = lazy(() => import('@cluaiz/ui/code').then(module => ({ default: module.CodeEditor })));

/** The chat whose side pane takes a page of its answers. Null: there is no free pane, so it opens in a dialog. */
export const ArtifactHome = createContext<string | null>(null);

const LANGUAGE = { page: 'html', drawing: 'xml', document: 'markdown' } as const;
const renderCode = (artifact: ChatArtifact) => <Suspense fallback={null}>
    <CodeEditor value={artifact.text} language={LANGUAGE[artifact.kind]} readOnly showToolbar={false} showStatusBar={false} minHeight={0} />
</Suspense>;
const renderDocument = (text: string) => <MarkdownRenderer content={text} />;

interface Opened { artifact: ChatArtifact; writing: boolean }

/** A block of an answer that may be a page, a drawing or a document: its card, and where a click opens it.
 *  `place` names the block in its chat, so a card that is built again still belongs to its open page. */
export function Artifact({ place, language, value, fallback }: { place?: string; language: string; value: string; fallback: React.ReactNode }) {
    const own = useId(), id = place ?? own, home = useContext(ArtifactHome);
    const { show, grow, rest, close } = useArtifactStore.getState();
    // Written in an effect: when `id` changes, the one before still gets its own last text
    const last = useRef({ language, value });
    useEffect(() => () => rest(id, last.current.language, last.current.value), [id, rest]);
    useEffect(() => { last.current = { language, value }; }, [language, value]);
    const beside = useArtifactStore(state => state.open?.id === id && state.open.chatId === home);
    const [dialog, setDialog] = useState<Opened | null>(null);
    const [full, setFull] = useState(false);
    const open = beside || Boolean(dialog);
    return <>
        <ChatArtifactCard language={language} value={value} fallback={fallback} open={open}
            onOpen={(artifact, writing) => {
                if (beside) close();
                else if (home) show({ id, chatId: home, artifact, writing });
                else setDialog({ artifact, writing });
            }}
            onGrow={(artifact, writing) => {
                if (beside) grow(id, artifact, writing);
                else setDialog(now => now && now.artifact === artifact && now.writing === writing ? now : { artifact, writing });
            }} />
        <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} size={full ? 'full' : 'xl'} aria-label={dialog?.artifact.title} showClose={false}
            scrollBody={false} className="h-[calc(100dvh-6rem)]" bodyClassName="flex min-h-0 flex-1 flex-col p-0">
            {dialog && <ChatArtifactView artifact={dialog.artifact} writing={dialog.writing} onClose={() => setDialog(null)}
                maximized={full} onToggleMaximized={() => setFull(!full)} renderCode={renderCode} renderDocument={renderDocument} frameAddress={nativeApi.pageFrameAddress} />}
        </Dialog>
    </>;
}

/** The open page, drawing or document in the pane beside the chat. */
export function ArtifactPane() {
    const open = useArtifactStore(state => state.open);
    const maximized = useLayoutStore(state => state.workspaceMaximized), toggle = useLayoutStore(state => state.toggleWorkspaceMaximized);
    if (!open) return null;
    return <ChatArtifactView key={open.id} artifact={open.artifact} writing={open.writing} onClose={useArtifactStore.getState().close}
        maximized={maximized} onToggleMaximized={toggle} renderCode={renderCode} renderDocument={renderDocument} frameAddress={nativeApi.pageFrameAddress} />;
}
