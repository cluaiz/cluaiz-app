import { callCep } from '../../client/cep';
import type { RequestOptions } from '../../client/types';
import type { ChatMessage } from '../../../store/chat/types';

export type SessionSharing = 'owner' | 'members' | 'org';

export interface SessionHeader {
    id: string;
    title?: string | null;
    project_id?: string | null;
    org_id?: string | null;
    owner?: string | null;
    kind?: string | null;
    /** The session this one belongs to, such as an automation's session for a chat its steps keep */
    parent?: string | null;
    share?: SessionSharing | null;
    created?: string;
    updated?: string;
    last_seq: number;
    app?: Record<string, unknown> | null;
    /** The automation of a session of kind `automation` or `run` */
    automation?: string | null;
    /** The record of a session of kind `run`: status and times */
    run?: Record<string, unknown> | null;
}

/** A file the user sent in a chat. Its bytes: `ref` with `getBlob`, or `url`; with neither they are inside the message. */
export interface SentFile {
    session_id: string;
    message_id: string;
    name: string;
    type: string;
    size: number;
    date: string;
    ref?: string;
    url?: string;
}
export interface SentFilesPage {
    files: SentFile[];
    total: number;
    next?: string | null;
    /** Some chats are not read yet: ask again */
    building: boolean;
}

/** A session the chat list shows: a header with no kind is a chat */
export const isChat = (header: SessionHeader) => !header.kind || header.kind === 'chat';

export const chatRecordsApi = {
    create: (project_id?: string, title?: string, org_id?: string) =>
        callCep<SessionHeader>('sessions.create', { project_id, title, org_id }),
    /** Chats only (`kind: chat`, also a header with no kind): an automation's own session, its runs and an agent's
     * conversation are kept by the Engine as sessions too, and are no chats to list. Sorted here, not with the
     * Engine's `kind` filter: an Engine from before that filter refuses the whole request */
    list: (project_id?: string, org_id?: string, signal?: AbortSignal) =>
        callCep<{ sessions: SessionHeader[]; total: number }>('sessions.list', { project_id, org_id, limit: 5000 }, { signal })
            .then(page => ({ ...page, sessions: page.sessions.filter(isChat) })),
    /** The sessions of automations and of their runs, headers only. An Engine from before the `kind` filter refuses it: then every session is read */
    automations: (signal?: AbortSignal): Promise<SessionHeader[]> => {
        const read = (kind?: string[]) => callCep<{ sessions: SessionHeader[] }>('sessions.list', { limit: 5000, ...(kind && { kind }) }, { signal })
            .then(page => page.sessions.filter(header => header.kind === 'automation' || header.kind === 'run'));
        return read(['automation', 'run']).catch(reason => { if ((reason as { code?: unknown })?.code === -32602) return read(); throw reason; });
    },
    header: (session_id: string) => callCep<SessionHeader>('sessions.header', { session_id }),
    saveHeader: (session_id: string, title?: string, project_id?: string, app?: Record<string, unknown>) =>
        callCep<SessionHeader>('sessions.set_header', { session_id, title, project_id, app }),
    setSharing: (session_id: string, share: SessionSharing) =>
        callCep<SessionHeader>('sessions.set_header', { session_id, share }),
    messages: (session_id: string, limit?: number, offset?: number, options?: RequestOptions) =>
        callCep<{ messages: ChatMessage[]; total: number }>('sessions.messages', { session_id, limit, offset }, options),
    write: (session_id: string, messages: ChatMessage[], replace: boolean, write_id: string, options?: RequestOptions) =>
        callCep<{ written: number; total: number }>('sessions.put_messages', { session_id, messages, replace, write_id }, options),
    /** The files sent in every chat, newest first, without reading the messages */
    files: (params: { limit?: number; after?: string; project_id?: string; query?: string; type?: string }, signal?: AbortSignal) =>
        callCep<SentFilesPage>('sessions.files', params, { signal, timeoutMs: 30_000 }),
    putBlob: (session_id: string, base64: string) =>
        callCep<{ ref: string; size: number }>('sessions.put_blob', { session_id, base64 }),
    getBlob: (session_id: string, ref: string) =>
        callCep<{ base64: string; size: number }>('sessions.get_blob', { session_id, ref }),
};
