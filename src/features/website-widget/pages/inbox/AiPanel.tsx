import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { useChatStore } from '../../../../store/chat/useChatStore';
import { useEngineStore } from '../../../../store/engine/useEngineStore';
import { chatRequestModel, useProvidersStore } from '../../../../store/cloud/useProvidersStore';
import { OwnBlocks } from '../../../../components/connected/MarkdownRenderer';
import { ChatWorkspace } from '../../../chat/components/ChatWorkspace';
import { openToolkitSection } from '../../../chat/components/chatInputHelpers';
import { OpenChat } from '../../../chat/components/SideChats';
import type { ChatSubject } from '../../../chat/utils/chatSubject';
import { setDraftWidget } from '../../../chat/utils/draftChat';
import type { ChatMessage, ChatRow } from '../../data/chatRecords.ts';
import { aiChatOf, answerOf, draftOf, keepAiChat, spokenSubject, writtenSubject, type DraftPlace } from './aiHelp.ts';
import { DRAFT_BLOCK, DraftViews } from './DraftCard';
import { nameOf } from './inboxText.ts';

export interface AiPanelProps {
    row: ChatRow;
    /** The messages of the visitor's chat as they are now */
    talk: React.RefObject<readonly ChatMessage[]>;
    /** "Talk with AI" was pressed: a call begins when the chat is open */
    talking: boolean;
    onTalkStart(): void;
    onCalling(calling: boolean): void;
    /** A draft for the reply box. It is never sent from here. */
    onDraft(text: string): void;
    /** Where this draft is now */
    placeOf(text: string): DraftPlace | null;
    /** The reply box is behind this panel: shows it */
    onShowReply?(): void;
}

/** The App's own chat with the AI, about one visitor chat. Give it the visitor chat's id as `key`: each has its own, so a draft cannot get into another one. */
export function AiPanel({ row, talk, talking, onTalkStart, onCalling, onDraft, placeOf, onShowReply }: AiPanelProps) {
    const hydrated = useChatStore(state => state.isHydrated), failed = useChatStore(state => Boolean(state.historyError));
    // Chosen once per reading of the chats: a new chat that gets its id with the first question keeps its window
    const known = useMemo(() => { const id = aiChatOf(row.session_id); return id && useChatStore.getState().sessions[id] ? id : null; }, [row.session_id, hydrated, failed]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { setDraftWidget(row.widget_id); return () => setDraftWidget(undefined); }, [row.widget_id]);
    if (!hydrated) return <PageSkeleton variant="chat" label="Opening chat" />;
    return <OpenChat key={known ?? 'new'} chatId={known}><Talk {...{ row, talk, talking, onTalkStart, onCalling, onDraft, placeOf, onShowReply }} /></OpenChat>;
}

function Talk({ row, talk, talking, onTalkStart, onCalling, onDraft, placeOf, onShowReply }: AiPanelProps) {
    const active = useChatStore(state => state.activeSessionId), messages = useChatStore(state => (active ? state.sessions[active]?.messages : undefined)) ?? [];
    const answering = useChatStore(state => state.streamingSessionId !== null && state.streamingSessionId === active);
    const online = useEngineStore(state => Boolean(state.permissions) && state.fetchStatus !== 'error'), local = useEngineStore(state => state.permissions?.chat_models?.text);
    useProvidersStore(state => state.chatModel);
    const model = chatRequestModel(local);
    const latest = useRef(row), draft = draftOf(messages), answer = answering || draft ? null : answerOf(messages);
    latest.current = row;
    useEffect(() => { if (active) keepAiChat(row.session_id, active); }, [active, row.session_id]);
    // What was there when the chat was opened is an old draft
    const seen = useRef(draft), [placed, setPlaced] = useState(false);
    useEffect(() => {
        if (draft === seen.current) return;
        seen.current = draft;
        setPlaced(Boolean(draft));
        if (draft) onDraft(draft);
    }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
    const subject = useMemo<ChatSubject>(() => ({ written: () => writtenSubject(latest.current, talk.current ?? []), spoken: () => spokenSubject(latest.current, talk.current ?? []) }), [talk]);
    const name = nameOf(row).text, use = (text: string) => { setPlaced(true); onDraft(text); };
    return <>
        <div role="note" className="flex shrink-0 flex-wrap items-center gap-x-sm gap-y-xs border-b border-[var(--border-color)] px-md py-sm text-xs text-[var(--text-secondary)]">
            <span className="min-w-0 flex-1 basis-40">{placed ? 'The draft is ready for the reply box. Nothing was sent.' : <>Only you and the AI. <span dir="auto">{name}</span> does not see this chat.</>}</span>
            {answer && <Button size="sm" variant="outline" title="Puts the last answer into the reply box. Nothing is sent." onClick={() => use(answer)}>Use as reply</Button>}
            {placed && onShowReply && <Button size="sm" variant="outline" onClick={onShowReply}>Show it</Button>}
        </div>
        {online && !model && <div role="status" className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-sm text-xs text-[var(--text-secondary)]">
            <span className="min-w-0 flex-1">No chat model is chosen, so the AI cannot answer yet.</span><Button size="sm" variant="outline" onClick={() => openToolkitSection('models')}>Open models</Button></div>}
        <OwnBlocks.Provider value={DRAFT_BLOCK}><DraftViews.Provider value={{ name, writing: answering, placeOf, onUse: use }}>
            <ChatWorkspace projectChat subject={subject} startCall={talking} onCallStart={onTalkStart} onCalling={onCalling} />
        </DraftViews.Provider></OwnBlocks.Provider>
    </>;
}
