import { downloadChat } from './chatExport';
import { useEffect, useRef, useState } from 'react';
import type { ChatWindowProps } from './ChatWindow';
import type { ChatWindowMessage as Message } from './ChatWindowMessages';
import type { ChatSendExtra } from './ChatWindowComposer';
import type { ChatSamplingSettings } from './ChatSettingsDialog';
import type { ChatApprovalMode } from './ChatApprovalPicker';
import { chatFileKind } from './modelInputs';

export interface ChatTurn extends ChatSendExtra {
    text: string;
    history: readonly Message[];
    historyFiles: ReadonlyMap<string, ChatSendExtra['attachments']>;
    reply: ChatWindowProps['replyingTo'];
    settings: ChatSamplingSettings;
    approval: ChatApprovalMode;
    effort: string | number;
    thinkMode: 'auto' | 'on' | 'off';
    budgetMessage: string;
    isPrivate: boolean;
}
export type ChatAnswerPatch = Partial<Omit<Message, 'id' | 'role' | 'onRetry' | 'streaming'>>;
export type ChatResponder = (turn: ChatTurn, update: (snapshot: ChatAnswerPatch) => void, signal: AbortSignal) => Promise<void>;

const stamp = () => ({ date: Date.now(), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });

/** Local conversation state for an independent ChatWindow. The responder owns transport and returns cumulative patches.
 * Mount with key={sessionId} when switching conversations. Nothing is written to disk. */
export function useChatSession(respond: ChatResponder, initial: Message[] = [], isPrivate = false) {
    const [messages, setMessages] = useState(initial);
    const [editing, edit] = useState<ChatWindowProps['editing']>(null);
    const [replyingTo, reply] = useState<ChatWindowProps['replyingTo']>(null);
    const [chatSettings, settings] = useState<ChatSamplingSettings>({});
    const [approval, approve] = useState<ChatApprovalMode>('');
    const [effort, setEffort] = useState<string | number>('medium');
    const [thinkMode, think] = useState<ChatTurn['thinkMode']>('auto');
    const [budgetMessage, budget] = useState('');
    const [archived, archive] = useState(false);
    const active = useRef<AbortController | null>(null);
    const attached = useRef(new Map<string, ChatSendExtra['attachments']>());
    const sequence = useRef(0);
    const last = useRef<{ id: string; turn: ChatTurn } | null>(null);
    const streaming = messages.some(m => m.streaming);
    const patch = (id: string, change: (m: Message) => Message) =>
        setMessages(list => list.map(m => m.id === id ? change(m) : m));
    const stop = () => {
        active.current?.abort();
        active.current = null;
        setMessages(list => list.map(m => m.streaming ? { ...m, streaming: false } : m));
    };
    useEffect(() => () => active.current?.abort(), []);
    const reset = (next: Message[] = []) => {
        stop(); attached.current.clear(); last.current = null; edit(null); reply(null); archive(false); setMessages(next);
    };
    const run = (turn: ChatTurn, user: Message) => {
        if (active.current) return false;
        const abort = new AbortController();
        active.current = abort;
        const id = 'answer-' + (++sequence.current) + '-' + Date.now();
        const retained = new Set(turn.history.map(m => m.id));
        for (const key of attached.current.keys()) if (!retained.has(key)) attached.current.delete(key);
        if (turn.attachments.length) attached.current.set(user.id, turn.attachments);
        last.current = { id, turn };
        setMessages([...turn.history, user, { id, role: 'assistant', text: '', streaming: true, ...stamp() }]);
        edit(null); reply(null);
        const update = (data: ChatAnswerPatch) => {
            if (!abort.signal.aborted) patch(id, m => ({ ...m, ...data }));
        };
        void (async () => {
            try { await respond(turn, update, abort.signal); }
            catch (error) {
                update({ failed: true, text: 'Request failed: ' + (error instanceof Error ? error.message : 'Unable to send') });
            } finally {
                if (active.current === abort) {
                    active.current = null;
                    patch(id, m => ({ ...m, streaming: false }));
                }
            }
        })();
        return true;
    };
    const retry = () => {
        const prev = last.current;
        const index = messages.length - 2;
        if (messages[index]?.role !== 'user') return;
        if (index < 0 || active.current) return;
        const user = messages[index];
        if (prev && messages[messages.length - 1]?.id === prev.id) run({ ...prev.turn, history: messages.slice(0, index) }, user);
        else if (!user.attachments?.length) send(user.text, { attachments: [], files: [], skills: [] }, index);
    };
    const send = (text: string, extra: ChatSendExtra, index = (extra.queuedFor === undefined ? editing?.messageIndex : undefined) ?? messages.length) => {
        const turn = { ...extra, text, history: messages.slice(0, index), historyFiles: attached.current, reply: replyingTo, settings: chatSettings,
            approval, effort, thinkMode, budgetMessage, isPrivate };
        return run(turn, { id: 'user-' + sequence.current + '-' + Date.now(), role: 'user', text, ...stamp(),
            replyTo: replyingTo ? { from: messages[replyingTo.messageIndex]?.role ?? '', text: replyingTo.text } : undefined,
            attachments: extra.attachments.map(({ id, name, type, size, pastedContent, previewUrl }) => {
                const kind = chatFileKind(name, type);
                return { id, name, type, size, pastedContent, previewUrl, kind: kind === 'image' ? 'image' : kind === 'audio' || kind === 'video' ? 'media' : 'document' };
            }) });
    };
    const remove = (indices: number[]) => {
        const ids = new Set(indices.map(i => messages[i]?.id));
        if (messages.some(m => ids.has(m.id) && m.streaming)) stop();
        if (messages.some(m => ids.has(m.id) && (m.role === 'user' || m.id === last.current?.id))) last.current = null;
        for (const id of ids) attached.current.delete(id);
        edit(null); reply(null); setMessages(list => list.filter(m => !ids.has(m.id)));
    };
    const props: ChatWindowProps = {
        messages: messages.map((m, i) => i === messages.length - 1 && m.role === 'assistant' && !streaming &&
            (last.current?.id === m.id || (messages[i - 1]?.role === 'user' && !messages[i - 1].attachments?.length)) ? { ...m, onRetry: retry } : m),
        onExport: format => downloadChat(messages, format),
        streaming, onSend: send, onStop: stop, isPrivate, editing, replyingTo, onCancelReply: () => reply(null),
        onCancelEdit: () => edit(null), archived, onArchiveChange: archive,
        chatMenu: { isArchived: archived, isPrivateChat: isPrivate }, onDeleteMessages: remove,
        onDeleteChat: () => reset(), chatMenuItems: rows => rows.filter(row => row.id !== 'close'), onChatAction: action => { if (action === 'archive') archive(!archived); },
        canEditMessage: (m, i) => !streaming && !m.attachments?.length && m.role === 'user' && !messages.slice(i + 1).some(n => n.role === 'user'),
        onMessageAction(action, m, i) {
            if (action === 'edit') { reply(null); edit({ messageIndex: i, text: m.text }); }
            if (action === 'reply') { edit(null); reply({ messageIndex: i, text: m.text, type: 'message' }); }
            if (action === 'delete') remove([i]);
            if (action === 'pin') patch(m.id, row => ({ ...row, pinned: !row.pinned }));
            if (action === 'bookmark') patch(m.id, row => ({ ...row, bookmarked: !row.bookmarked }));
        },
        onMessageReact: (emoji, m) => patch(m.id, row => ({ ...row, reactions: row.reactions?.includes(emoji) ? [] : [emoji] })),
        approval, onApprovalChange: approve, effort, onEffortChange: value => setEffort(/^\d+$/.test(value) ? Number(value) : value), thinkMode, onThinkModeChange: think,
        budgetMessage, onBudgetMessageChange: budget, chatSettings, onResetChatSettings: () => settings({}),
        onChatSettingsChange: change => settings(old => ({ ...old, ...change })),
    };
    return { props, messages, reset, edit, reply, retry };
}
