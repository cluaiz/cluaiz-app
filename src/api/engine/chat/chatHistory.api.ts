import { callCep } from '../../client/cep';
import type { ChatMessage } from '../../../store/chat/types';

export interface SessionHeader {
    id: string;
    title?: string | null;
    project_id?: string | null;
    created?: string;
    updated?: string;
    last_seq: number;
    app?: Record<string, unknown> | null;
}

export const chatRecordsApi = {
    list: (project_id?: string) =>
        callCep<{ sessions: SessionHeader[]; total: number }>('sessions.list', { project_id, limit: 5000 }),
    header: (session_id: string) => callCep<SessionHeader>('sessions.header', { session_id }),
    saveHeader: (session_id: string, title?: string, project_id?: string, app?: Record<string, unknown>) =>
        callCep<SessionHeader>('sessions.set_header', { session_id, title, project_id, app }),
    messages: (session_id: string, limit?: number, offset?: number) =>
        callCep<{ messages: ChatMessage[]; total: number }>('sessions.messages', { session_id, limit, offset }),
    write: (session_id: string, messages: ChatMessage[], replace: boolean, write_id: string) =>
        callCep<{ written: number; total: number }>('sessions.put_messages', { session_id, messages, replace, write_id }),
    putBlob: (session_id: string, base64: string) =>
        callCep<{ ref: string; size: number }>('sessions.put_blob', { session_id, base64 }),
    getBlob: (session_id: string, ref: string) =>
        callCep<{ base64: string; size: number }>('sessions.get_blob', { session_id, ref }),
};
