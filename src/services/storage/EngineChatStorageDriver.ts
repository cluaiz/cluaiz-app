import { CepError } from '../../api/client/cep';
import { chatRecordsApi, type SessionHeader } from '../../api/engine/chat/chatHistory.api';
import { chatHistoryApi } from '../../api/engine/chat/history';
import type { ChatMessage } from '../../store/chat/types';
import { toSniffedDataUri } from '../../utils/mimeSniffer';
import type { IChatStorageDriver, SessionIndexItem, SessionMetadata, SessionsIndex } from './types';

const indexFields = [
    'extensionId', 'widget', 'section', 'projectId', 'projectFileIds', 'tags', 'pinned', 'pinnedAt', 'favourite',
    'archived', 'archivedAt', 'muted', 'messageCount', 'lastMessagePreview',
] as const;

function metadata(header: SessionHeader): SessionMetadata {
    return {
        ...header.app,
        id: header.id,
        title: header.title ?? '',
        // The Engine knows whether anything was written. A saved 0 beside written lines was never counted, so it is unknown
        ...(header.last_seq === 0 ? { messageCount: 0 } : header.last_seq && header.app?.messageCount === 0 ? { messageCount: undefined } : {}),
        createdAt: Date.parse(header.created ?? '') || 0,
        updatedAt: Date.parse(header.updated ?? '') || 0,
        engineProjectId: header.project_id ?? undefined,
        parent: header.parent ?? undefined,
        orgId: header.org_id ?? undefined,
    };
}

export class EngineChatStorageDriver implements IChatStorageDriver {
    private indexBaseline = new Map<string, SessionIndexItem>();

    async loadSessionsIndex(): Promise<SessionsIndex> {
        const { sessions: records } = await chatRecordsApi.list();
        const sessions = records.map(metadata);
        this.indexBaseline = new Map(sessions.map((session) => [session.id, session]));
        return { version: 1, lastActiveSessionId: null, sessions };
    }

    async saveSessionsIndex({ sessions }: SessionsIndex): Promise<void> {
        for (const session of sessions) {
            const before = this.indexBaseline.get(session.id);
            const appChanges = indexFields.filter((field) => JSON.stringify(before?.[field]) !== JSON.stringify(session[field]));
            const title = session.title && before?.title !== session.title ? session.title : undefined;
            const project = before?.engineProjectId === session.engineProjectId ? undefined : session.engineProjectId;
            if (title === undefined && project === undefined && appChanges.length === 0) continue;
            const existing = await this.headerOrNull(session.id);
            const app = { ...existing?.app };
            for (const field of appChanges) {
                const value = session[field];
                if (value === undefined) delete app[field];
                else app[field] = value;
            }
            await chatRecordsApi.saveHeader(session.id, title, project, appChanges.length ? app : undefined);
            this.indexBaseline.set(session.id, session);
        }
    }

    private async headerOrNull(id: string) {
        try { return await chatRecordsApi.header(id); }
        catch (error) {
            if (error instanceof CepError && (error.data as { type?: string } | undefined)?.type === 'session_not_found') return null;
            throw error;
        }
    }

    async loadSessionMetadata(id: string): Promise<SessionMetadata | null> {
        const header = await this.headerOrNull(id);
        return header ? metadata(header) : null;
    }

    async saveSessionMetadata(id: string, session: SessionMetadata): Promise<void> {
        const header = await this.headerOrNull(id);
        const app = { ...header?.app };
        for (const field of ['extensionId', 'widget', 'section', 'projectId', 'projectFileIds', 'model', 'systemPrompt'] as const) {
            if (session[field] !== undefined) app[field] = session[field];
        }
        await chatRecordsApi.saveHeader(id, session.title && session.title !== header?.title ? session.title : undefined, session.engineProjectId, app);
    }

    async loadSessionMessages(id: string, limit?: number, offset?: number, timeoutMs?: number): Promise<ChatMessage[]> {
        return (await chatRecordsApi.messages(id, limit, offset, timeoutMs ? { timeoutMs } : undefined)).messages;
    }

    loadSessionPage(id: string, limit: number, offset = 0) {
        return chatRecordsApi.messages(id, limit, offset);
    }

    /** `leaving`: the page closes, and the request goes on without it. A browser does that for at most 64 KB; a longer one is tried without it. */
    private async write(id: string, messages: ChatMessage[], replace: boolean, leaving: boolean): Promise<void> {
        const keepalive = leaving && new Blob([JSON.stringify(messages)]).size < 60_000;
        await chatRecordsApi.write(id, messages, replace, crypto.randomUUID(), keepalive ? { keepalive } : undefined);
    }

    async appendMessage(id: string, message: ChatMessage, leaving = false): Promise<void> {
        await this.write(id, [message], false, leaving);
    }

    async saveMessages(id: string, messages: ChatMessage[]): Promise<void> {
        await chatRecordsApi.write(id, messages, false, crypto.randomUUID());
    }

    async deleteMessage(id: string, messageId: string): Promise<void> {
        await this.deleteMessages(id, [messageId]);
    }

    async deleteMessages(id: string, messageIds: string[]): Promise<void> {
        const targets = new Set(messageIds.filter(Boolean));
        if (targets.size === 0) return;
        const messages = await this.loadSessionMessages(id);
        const remaining = messages.filter((message) => !targets.has(message.id));
        if (remaining.length === messages.length) return;
        await this.saveAllMessages(id, remaining);
    }

    async saveAllMessages(id: string, messages: ChatMessage[], leaving = false): Promise<void> {
        await this.write(id, messages, true, leaving);
    }

    async deleteSession(id: string, assertCurrent = () => {}): Promise<void> {
        assertCurrent();
        await chatHistoryApi.deleteSession(id);
        this.indexBaseline.delete(id);
    }

    async saveAsset(id: string, _fileName: string, data: Uint8Array | Blob): Promise<string> {
        const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
        const chunks: string[] = [];
        for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
        return (await chatRecordsApi.putBlob(id, btoa(chunks.join('')))).ref;
    }

    async resolveAssetUrl(id: string, ref: string): Promise<string> {
        const { base64 } = await chatRecordsApi.getBlob(id, ref);
        return toSniffedDataUri(base64, '');
    }
}
