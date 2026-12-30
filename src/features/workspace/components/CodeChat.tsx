import { useState } from 'react';
import { useChatStore } from '../../../store/chat/useChatStore';
import type { ChatSession } from '../../../store/chat/types';
import { SideChats } from '../../chat/components/SideChats';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { Button } from '@cluaiz/ui/button';
import { openCode } from '../../notebook/openProjectIde';
import { CodeToolHint } from './CodeToolHint';

const lastChat = new Map<string, string | null>();
type Props = { scope: string; personal?: boolean; id: string; root: string; chat: string | null; org?: string };

export function CodeChat(props: Props) {
    const ready = useChatStore(s => s.isHydrated);
    const failed = useChatStore(s => s.historyError);
    if (failed) return <Button onClick={() => void useChatStore.getState().hydrateFromStorage()}>Retry project chats</Button>;
    if (!ready) return <p role="status">Opening chats…</p>;
    return <History key={props.chat} {...props} />;
}

function History({ id, root, chat, org, scope, personal }: Props) {
    const key = JSON.stringify([scope, id]);
    const belongs = (s: ChatSession) => s.engineProjectId === id && !s.archived && !s.isIncognito
        && !s.widget && !s.automation && !s.extensionId && !s.section && (s.orgId ? s.orgId === org : !org || personal === true);
    const [initial] = useState(() => {
        if (chat) return chat;
        const sessions = useChatStore.getState().sessions;
        const last = lastChat.get(key);
        if (last === null || (last && sessions[last] && belongs(sessions[last]))) return last;
        return Object.values(sessions).filter(belongs).sort((a,b) => b.updatedAt - a.updatedAt)[0]?.id ?? null;
    });
    const [selected, select] = useState<string | null | undefined>(initial);
    const active = useChatStore(s => s.activeSessionId);
    const draft = useChatStore(s => s.draftProjectId);
    const sessions = useChatStore(s => s.sessions);
    const valid = (key: string) => sessions[key] && belongs(sessions[key]);
    if (selected && !valid(selected)) return <div className="m-auto p-md" role="alert">
        This chat is unavailable in this project.
        <Button onClick={() => chat ? openCode(id) : select(undefined)}>Project chats</Button>
    </div>;
    const matches = active ? valid(active) && (!selected || selected === active) : !selected && draft === id;
    return <SideChats projectId={id} belongs={belongs} empty="Start a chat about this project."
        start={selected} onOpen={next => { if (!next || valid(next)) {
            select(next);
            if (next !== undefined && (next !== null || !useChatStore.getState().activeSessionId)) lastChat.set(key, next);
        } }}>
        <CodeToolHint />
        {matches && <ChatWorkspace projectChat projectRoot={root} codeDraft={JSON.stringify([scope,id,active])} />}
    </SideChats>;
}
