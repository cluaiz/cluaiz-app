import { useEffect, useRef, useState } from 'react';
import type { ChatWindowProps } from './ChatWindow';
import type { ChatWindowMessage } from './ChatWindowMessages';
import { downloadChat } from './chatExport';

type Handle = { readonly id: string };
type Job<T> = { result: Promise<T>; cancel(): void };
type Snapshot = { id: string; title: string; messages: readonly {
    id: string; sender: 'user' | 'assistant' | 'system'; text: string; time: string; date: number; thinking?: string;
}[] };

export interface SavedChatConnection {
    readonly grantedCapabilities: readonly string[];
    chat: {
        read(handle: Handle): Job<Snapshot>;
        send(handle: Handle, request: { input: string; model: string },
            listener: (event: { type: 'text' | 'reasoning'; text: string }) => void): Job<void>;
    };
}

/** Pass the original handle returned by chat.create or chat.open. Key ChatWindow by handle.id to isolate drafts.
 * Saved chat history is owned by the App. Never resend a transcript or retry a write after a failed read. */
export function useSavedChat(connection: SavedChatConnection, handle: Handle, model: string) {
    const [snapshot, setSnapshot] = useState<{ connection: SavedChatConnection; handle: Handle; data: Snapshot }>();
    const [issue, report] = useState('');
    const [pending, setPending] = useState<ChatWindowMessage[]>([]);
    const [revision, reload] = useState(0);
    const active = useRef<Job<void> | null>(null);
    const granted = connection.grantedCapabilities;
    const readable = granted.includes('chat.sessions');
    const readOnly = !readable || !granted.includes('chat.send');
    const data = readable && snapshot?.connection === connection && snapshot.handle === handle ? snapshot.data : undefined;

    useEffect(() => {
        let live = true;
        setSnapshot(undefined);
        setPending([]);
        if (!readable) { report('Chat history permission required.'); return; }
        report('');
        let job: Job<Snapshot> | undefined;
        void (async () => {
            try {
                job = connection.chat.read(handle);
                const value = await job.result;
                if (value.id !== handle.id) throw Error('Unexpected conversation.');
                if (live) setSnapshot({ connection, handle, data: value });
            } catch (error) {
                if (live) report(error instanceof Error ? error.message : 'Could not open chat.');
            }
        })();
        return () => {
            live = false;
            job?.cancel();
            const sending = active.current;
            active.current = null;
            sending?.cancel();
        };
    }, [connection, handle, readable, revision]);

    const messages: ChatWindowMessage[] = [];
    if (data) {
        for (const { id, sender, text, time, date, thinking } of data.messages) {
            if (sender !== 'system') messages.push({ id, role: sender, text, time, date, thinking });
        }
        messages.push(...pending);
    }
    const refresh = () => {
        if (active.current) return;
        setSnapshot(undefined);
        reload(n => n + 1);
    };
    const props: ChatWindowProps = {
        messages, textOnly: true, readOnly, disabled: !model.trim() || !data,
        streaming: !!data && pending.length > 0, queueWhileStreaming: false,
        onExport: format => downloadChat(messages, format),
        onStop: () => active.current?.cancel(),
        onSend(input, extra) {
            if (readOnly || active.current || !data || !model.trim() || !input.trim()) return false;
            if (extra.attachments.length || extra.files.length || extra.skills.length) {
                report('Saved chats accept text only.'); return false;
            }
            report('');
            const user: ChatWindowMessage = { id: crypto.randomUUID(), role: 'user', text: input };
            const answer: ChatWindowMessage = { id: crypto.randomUUID(), role: 'assistant', text: '', streaming: true };
            setPending([user, answer]);
            try {
                const job = connection.chat.send(handle, { input, model }, event => {
                    setPending(rows => {
                        if (rows[1]?.id !== answer.id) return rows;
                        const key = event.type === 'text' ? 'text' : 'thinking';
                        return [user, { ...rows[1], [key]: (rows[1][key] ?? '') + event.text }];
                    });
                });
                active.current = job;
                void job.result.then(() => {
                    if (active.current !== job) return;
                    active.current = null;
                    refresh();
                }, error => {
                    if (active.current !== job) return;
                    active.current = null;
                    setPending([]);
                    report(error instanceof Error ? error.message : 'Send failed. Reload the conversation to check its history.');
                });
                return true;
            } catch (error) {
                setPending([]);
                report(error instanceof Error ? error.message : 'Send failed.');
                return false;
            }
        },
    };
    return { props, issue, title: data?.title, refresh };
}
