import React, { createContext, lazy, Suspense, useContext, useEffect, useId, useRef, useState } from 'react';
import { ChatArtifactCard, ChatArtifactView, readArtifact, type ChatArtifact } from '@cluaiz/ui/chat';
import { Dialog } from '@cluaiz/ui/overlay';
import { nativeApi } from '../../api/app/native';
import { useArtifactStore } from '../../store/chat/useArtifactStore';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { artifactsOffered, findChatArtifacts, useArtifactItems } from '../../store/library/useArtifactItems';
import { itemOf, messageAt, saveBlock } from '../../features/chat/utils/saveAnswer';
import { Button } from '@cluaiz/ui/button';
import { ContentSkeleton } from '../../features/library/components/ContentSkeleton';
import { MarkdownRenderer } from './MarkdownRenderer';

const CodeEditor = lazy(() => import('@cluaiz/ui/code').then(module => ({ default: module.CodeEditor })));

/** The chat whose side pane takes a page of its answers. Null: there is no free pane, so it opens in a dialog. */
export const ArtifactHome = createContext<string | null>(null);

/** The chat the cards belong to. Null: nothing is known about saved items there. */
export const ArtifactChat = createContext<string | null>(null);

const LANGUAGE = { page: 'html', drawing: 'xml', document: 'markdown' } as const;
export const renderCode = (artifact: ChatArtifact) => <Suspense fallback={null}>
    <CodeEditor value={artifact.text} language={LANGUAGE[artifact.kind]} readOnly showToolbar={false} showStatusBar={false} minHeight={0} />
</Suspense>;
export const renderDocument = (text: string) => <MarkdownRenderer content={text} />;

/** A block of a saved chat that is not in the list, because it was made before or its save failed, can be saved by hand. */
function SaveButton({ chatId, place, artifact }: { chatId: string | null; place: string; artifact: ChatArtifact }) {
    const messageId = chatId ? messageAt(chatId, place) : undefined;
    const kept = useChatStore(state => Boolean(chatId && state.sessions[chatId] && !state.sessions[chatId].isIncognito));
    const offered = useArtifactItems(state => state.offered && state.status === 'ready' && !itemOf(state, messageId, artifact, chatId));
    const [busy, setBusy] = useState(false);
    if (!chatId || !messageId || !kept || !offered) return null;
    return <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => {
        setBusy(true);
        void saveBlock(chatId, messageId, Number(place.slice(place.lastIndexOf(':') + 1)), artifact).finally(() => setBusy(false));
    }}>Save</Button>;
}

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
    const chatId = useContext(ArtifactChat), messageId = chatId && place ? messageAt(chatId, place) : undefined;
    const kept = useChatStore(state => Boolean(chatId && !state.sessions[chatId]?.isIncognito));
    const epoch = useArtifactItems(state => state.epoch);
    useEffect(() => {
        if (chatId && kept) void artifactsOffered().then(offered => offered ? findChatArtifacts(chatId) : undefined);
    }, [chatId, kept, epoch]);
    const note = useArtifactItems(state => {
        const artifact = messageId && state.offered ? readArtifact(language, value) : null;
        if (!artifact || artifact === 'unknown') return undefined;
        const item = itemOf(state, messageId, artifact, chatId);
        return item ? item.deleted ? 'In Trash' : 'Saved' : place && state.unsaved[place] ? 'Not saved' : undefined;
    });
    return <>
        <ChatArtifactCard language={language} value={value} fallback={fallback} open={open} note={note}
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
                actions={!dialog.writing && place ? <SaveButton chatId={chatId} place={place} artifact={dialog.artifact} /> : undefined}
                maximized={full} onToggleMaximized={() => setFull(!full)} waiting={<ContentSkeleton shape="page" />} renderCode={renderCode} renderDocument={renderDocument} frameAddress={nativeApi.pageFrameAddress} />}
        </Dialog>
    </>;
}

/** The open page, drawing or document in the pane beside the chat. */
export function ArtifactPane() {
    const open = useArtifactStore(state => state.open);
    const maximized = useLayoutStore(state => state.workspaceMaximized), toggle = useLayoutStore(state => state.toggleWorkspaceMaximized);
    if (!open) return null;
    return <ChatArtifactView key={open.id} artifact={open.artifact} writing={open.writing} onClose={useArtifactStore.getState().close}
        actions={open.writing ? undefined : <SaveButton chatId={open.chatId} place={open.id} artifact={open.artifact} />}
        maximized={maximized} onToggleMaximized={toggle} waiting={<ContentSkeleton shape="page" />} renderCode={renderCode} renderDocument={renderDocument} frameAddress={nativeApi.pageFrameAddress} />;
}
