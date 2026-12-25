import { useRef } from 'react';
import { create } from 'zustand';
import { isStartRow, isTemporaryRow } from './temporaryRow';
import type { ChatMessage, ChatSession } from './types';
import { useChatStore } from './useChatStore';

type Chats = Record<string, ChatSession>;

/** The answer to a typed message while it is written. A call can put a row behind it, so it is known by its id; without one it is the last row. */
export function writtenRow(chat: ChatSession | undefined, streaming: string | null, written?: string | null): ChatMessage | undefined {
    const row = !chat || chat.id !== streaming ? undefined : written ? chat.messages.find(message => message.id === written) : chat.messages.at(-1);
    return row?.sender === 'assistant' ? row : undefined;
}

/** Only messages that are still being said or written have changed. */
function onlyGrows(before: ChatSession, now: ChatSession, streaming: string | null, written?: string | null): boolean {
    const answer = writtenRow(now, streaming, written);
    if (before.messages.length !== now.messages.length || !now.messages.every((row, at) => row === before.messages[at] || (row.id === before.messages[at].id && (row === answer || isTemporaryRow(row))))) return false;
    return ([...new Set([...Object.keys(before), ...Object.keys(now)])] as (keyof ChatSession)[]).every(key => key === 'messages' || key === 'updatedAt' || before[key] === now[key]);
}

/** The chats for a list of chats. The same object is given back while only an unfinished message grows. */
export function listedChats(before: Chats, now: Chats, streaming: string | null, written?: string | null): Chats {
    const next: Chats = {};
    let same = Object.keys(before).length === Object.keys(now).length;
    for (const [id, chat] of Object.entries(now)) {
        const old = before[id];
        next[id] = old && (old === chat || onlyGrows(old, chat, streaming, written)) ? old : chat;
        same &&= next[id] === old;
    }
    return same ? before : next;
}

/** A row with words of a call that are still being said or written. */
const isGrowing = (message: { id: string }) => isTemporaryRow(message) && !isStartRow(message);

const sameBut = <T extends object>(but: (keyof T)[], a: T, b: T): boolean => (Object.keys({ ...a, ...b }) as (keyof T)[]).every(key => a[key] === b[key] || but.includes(key));

/** Between two states of the chats only the words of rows that still grow have changed. `streaming`: the chat that is answering, `written`: its answer. */
export function onlyWords(before: Chats, now: Chats, streaming: string | null = null, written?: string | null): boolean {
    const ids = Object.keys(now);
    const both = (a: string | undefined, b: string | undefined) => Boolean(a) === Boolean(b);
    return ids.length === Object.keys(before).length && ids.every(id => {
        const old = before[id], chat = now[id];
        if (old === chat) return true;
        if (!old || old.messages.length !== chat.messages.length) return false;
        const answer = writtenRow(chat, streaming, written);
        return sameBut(['messages', 'updatedAt'], old, chat) && chat.messages.every((row, at) => {
            const was = old.messages[at];
            return row === was || ((isGrowing(row) || row === answer) && both(row.text, was.text) && both(row.thinking, was.thinking) && both(row.postToolThinking, was.postToolThinking) && sameBut(['text', 'thinking', 'postToolThinking', 'date'], was, row));
        });
    });
}

/** What reads the chat itself (the scroll map, copy, export) is this far behind the words at most. */
const BEHIND_MS = 1000;
/** `sessions` as the chat page draws them: growing words alone bring a new state only once in this time. */
const useShown = create<{ sessions: Chats }>(() => ({ sessions: useChatStore.getState().sessions }));
let at = 0, due: ReturnType<typeof setTimeout> | undefined;
function catchUp(): void {
    clearTimeout(due);
    due = undefined;
    at = performance.now();
    useShown.setState({ sessions: useChatStore.getState().sessions });
}
useChatStore.subscribe(({ sessions, streamingSessionId, streamingMessageId }, { streamingSessionId: before, streamingMessageId: answer }) => {
    const shown = useShown.getState().sessions;
    if (sessions === shown) return;
    const left = at + BEHIND_MS - performance.now();
    // An answer that has ended takes its words from the page again
    if (left <= 0 || streamingSessionId !== before || streamingMessageId !== answer || !onlyWords(shown, sessions, streamingSessionId, streamingMessageId)) catchUp(); else due ??= setTimeout(catchUp, left);
});

/** `sessions` for the chat page. A growing row takes its words from `useRowText`, so the page is not drawn for each of them. */
export const useShownChats = (): Chats => useShown(state => state.sessions);

/** The words of a row as they are now, or its thinking; `text`: what the page was drawn with. */
export const useRowText = (chatId: string | null, id: string | undefined, text: string, part: 'text' | 'thinking' | 'postToolThinking' = 'text'): string => useChatStore(state => {
    if (!chatId || !id) return text;
    const chat = state.sessions[chatId];
    if (!isGrowing({ id }) && writtenRow(chat, state.streamingSessionId, state.streamingMessageId)?.id !== id) return text;
    return chat?.messages.find(row => row.id === id)?.[part] || text;
});

/** `sessions` of the store for a view that needs no unfinished words: it is not drawn again for each of them. */
export function useListedChats(): Chats {
    const last = useRef<Chats>({});
    return useChatStore(state => last.current = listedChats(last.current, state.sessions, state.streamingSessionId, state.streamingMessageId));
}
