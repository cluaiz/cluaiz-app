import { useEffect, useState } from 'react';
import { chatRecordsApi, type SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import { Button } from '../../../components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { pushChatRoute } from '../../../core/router';
import { useChatStore } from '../../../store/chat/useChatStore';
import { showPage, useLayoutStore } from '../../../store/ui/useLayoutStore';
import { errorText } from '../disk/diskApi';

export function WorkProjectChats({ projectId, onClose }: { projectId: string; onClose: () => void }) {
    const [chats, setChats] = useState<SessionHeader[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => {
        let live = true;
        chatRecordsApi.list(projectId).then(({ sessions }) => { if (live) setChats(sessions); })
            .catch((error) => { if (live) setError(errorText(error)); });
        return () => { live = false; };
    }, [projectId]);

    const enterChat = (id: string) => {
        onClose();
        useLayoutStore.getState().setActiveView('chat');
        showPage();
        pushChatRoute(id);
    };
    const openChat = async (id: string) => {
        const store = useChatStore.getState();
        if (!store.sessions[id]) await store.hydrateFromStorage();
        if (!useChatStore.getState().sessions[id]) throw new Error('Could not open the project chat.');
        await store.switchSession(id, false);
        enterChat(id);
    };

    return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent>
            <DialogHeader><DialogTitle>Project chats</DialogTitle></DialogHeader>
            <Button type="button" size="sm" onClick={() =>
                enterChat(useChatStore.getState().createNewSession(undefined, { engineProjectId: projectId }))}>New chat</Button>
            {error && <p role="alert" className="text-sm">{error}</p>}
            {chats === null && !error && <p role="status" className="text-sm">Loading chats…</p>}
            {chats?.length === 0 && <p className="text-sm text-[var(--text-muted)]">No chats in this project yet.</p>}
            <ul className="max-h-72 overflow-auto">
                {chats?.map((chat) => <li key={chat.id}>
                    <button type="button" className="w-full rounded-md p-2 text-left text-sm hover:bg-[var(--bg-tertiary)]"
                        onClick={() => void openChat(chat.id).catch((error) => setError(errorText(error)))}>
                        {chat.title || 'New Chat'}
                    </button>
                </li>)}
            </ul>
        </DialogContent>
    </Dialog>;
}
