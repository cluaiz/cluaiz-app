import type { ExtensionChatServices } from './chat';
import type { ExtensionChatHandle, ExtensionChatSnapshot, ExtensionStreamListener } from './client';
import type { ChatCompletionRequest } from '../api/engine/chat/chat.types';
import type { SessionHeader } from '../api/engine/chat/chatHistory.api';
import type { ChatMessage } from '../store/chat/types';
import { extensionTextPayload } from './requests';
import { buildChatHistory } from '../features/chat/utils/chatRequest';
import { MAX_EXTENSION_JOB_HISTORY } from './jobs';
import { EXTENSION_STATE_LIMIT_BYTES } from './storage';
import { guestMessage } from './guest/protocol';

export interface ScopedChatBackend {
    call<T>(method: string, params: object, signal: AbortSignal): Promise<T>;
    stream(payload: ChatCompletionRequest, listener: ExtensionStreamListener, signal: AbortSignal): Promise<void>;
}

/** Saved conversations belong to the extension's Engine user, not the App chat cache. */
export function createScopedChat(identity: { id: string }, backend: ScopedChatBackend): ExtensionChatServices {
    const handles = new WeakSet<ExtensionChatHandle>();
    const privateChats = new Map<string, ExtensionChatSnapshot>();
    const sending = new Set<string>();
    let closed = false;
    function bounded(snapshot: ExtensionChatSnapshot) {
        try { guestMessage('result', { id: Number.MAX_SAFE_INTEGER, value: snapshot }); }
        catch { throw Error('Chat history exceeds the supported size. Start another chat.'); }
        if (new TextEncoder().encode(JSON.stringify(snapshot)).byteLength > EXTENSION_STATE_LIMIT_BYTES) {
            throw Error('Chat history exceeds the supported size. Start another chat.');
        }
        return snapshot;
    }
    function retainPrivate(snapshot: ExtensionChatSnapshot) {
        bounded(snapshot);
        const candidates = [...privateChats.values()].filter(value => value.id !== snapshot.id);
        candidates.push(snapshot);
        if (new TextEncoder().encode(JSON.stringify(candidates)).byteLength > EXTENSION_STATE_LIMIT_BYTES) throw Error('Private chat storage is full. Start a new extension session.');
        privateChats.set(snapshot.id, snapshot);
    }
    function ready(signal: AbortSignal) {
        signal.throwIfAborted();
        if (closed) throw new DOMException('Extension chat is closed.', 'AbortError');
    }
    function issue(id: string) { const handle = Object.freeze({ id }); handles.add(handle); return handle; }
    async function header(id: string, signal: AbortSignal) {
        ready(signal);
        const value = await backend.call<SessionHeader>('sessions.header', { session_id: id }, signal);
        if (value.id !== id || value.app?.extensionId !== identity.id) throw Error('Chat is unavailable for this extension.');
        return value;
    }
    async function read(handle: ExtensionChatHandle, signal: AbortSignal): Promise<ExtensionChatSnapshot> {
        ready(signal);
        if (!handles.has(handle)) throw Error('Chat handle was not issued to this extension.');
        const local = privateChats.get(handle.id);
        if (local) return structuredClone(bounded(local));
        const saved = await header(handle.id, signal);
        const value = await backend.call<{ messages: ChatMessage[] }>('sessions.messages', { session_id: handle.id }, signal);
        if (!Array.isArray(value.messages) || value.messages.some(row => !row || typeof row.id !== 'string' || typeof row.text !== 'string'
            || !['user', 'assistant', 'system'].includes(row.sender))) throw Error('Engine returned invalid chat messages.');
        return bounded({ id: handle.id, title: saved.title ?? '', messages: value.messages });
    }
    return {
        create: async (options, signal) => {
            ready(signal);
            if (options && ((options.title !== undefined && (typeof options.title !== 'string' || !options.title.trim()))
                || (options.incognito !== undefined && typeof options.incognito !== 'boolean'))) throw Error('Invalid chat options.');
            if (options?.incognito) {
                if (privateChats.size >= MAX_EXTENSION_JOB_HISTORY) throw Error('Too many private extension chats.');
                const id = crypto.randomUUID();
                retainPrivate({ id, title: options.title ?? '', messages: [] });
                return issue(id);
            }
            const value = await backend.call<SessionHeader>('sessions.create', { title: options?.title }, signal);
            if (typeof value.id !== 'string' || !value.id) throw Error('Engine did not return a chat ID.');
            await backend.call('sessions.set_header', { session_id: value.id, app: { extensionId: identity.id } }, signal);
            await header(value.id, signal);
            return issue(value.id);
        },
        open: async (id, signal) => { await header(id, signal); return issue(id); },
        read,
        send: async (handle, request, listener, signal) => {
            const snapshot = await read(handle, signal);
            if (sending.has(handle.id)) throw Error('This chat is already answering.');
            sending.add(handle.id);
            try {
                const date = Date.now(), time = new Date(date).toLocaleTimeString();
                const user: ChatMessage = { id: crypto.randomUUID(), sender: 'user', text: request.input, date, time };
                const assistant: ChatMessage = { id: crypto.randomUUID(), sender: 'assistant', text: '', date, time, model: request.model };
                const payload = extensionTextPayload(request);
                bounded({ ...snapshot, messages: [...snapshot.messages, user] });
                await backend.stream({ ...payload, session_id: privateChats.has(handle.id) ? undefined : handle.id,
                    messages: buildChatHistory([...snapshot.messages, user]) as ChatCompletionRequest['messages'] }, event => {
                    ready(signal);
                    if (event.type === 'text') assistant.text += event.text;
                    else assistant.thinking = (assistant.thinking ?? '') + event.text;
                    if (new TextEncoder().encode(assistant.text + (assistant.thinking ?? '')).byteLength > EXTENSION_STATE_LIMIT_BYTES) throw Error('Extension answer exceeds the supported size.');
                    listener(event);
                }, signal);
                ready(signal);
                const messages = [...snapshot.messages, user, assistant];
                const updated = bounded({ ...snapshot, messages });
                if (privateChats.has(handle.id)) {
                    retainPrivate(updated);
                }
                else await backend.call('sessions.put_messages', { session_id: handle.id, messages: [user, assistant], replace: false, write_id: assistant.id }, signal);
            } finally { sending.delete(handle.id); }
        },
        dispose: () => { closed = true; privateChats.clear(); sending.clear(); },
    };
}
