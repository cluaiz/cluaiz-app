import type { ChatMessage } from '../../store/chat/types';

export interface SessionIndexItem {
    id: string;
    extensionId?: string;
    /** The automation whose steps keep this chat (the Engine's `app.automation`); absent on other chats */
    automation?: string;
    /** The session this chat belongs to: that of the automation whose step keeps it (read only) */
    parent?: string;
    /** What this chat was started beside, on a page of its own */
    widget?: string;
    /** The App section this chat was started in (`agents`) */
    section?: string;
    projectId?: string;
    engineProjectId?: string;
    orgId?: string;
    projectFileIds?: string[];
    title: string;
    createdAt: number;
    updatedAt: number;
    messageCount?: number;
    lastMessagePreview?: string;
    tags?: string[];
    pinned?: boolean;
    pinnedAt?: number;
    favourite?: boolean;
    archived?: boolean;
    archivedAt?: number;
    muted?: boolean;
}

export interface SessionsIndex {
    version: number;
    lastActiveSessionId: string | null;
    sessions: SessionIndexItem[];
}

/** Preserve every surviving entry; deletion does not invent a replacement selection. */
export function withoutSession(index: SessionsIndex, id: string): SessionsIndex {
    return { ...index, sessions: index.sessions.filter(session => session.id !== id),
        lastActiveSessionId: index.lastActiveSessionId === id ? null : index.lastActiveSessionId };
}

export interface SessionMetadata {
    id: string;
    extensionId?: string;
    /** The automation whose steps keep this chat (the Engine's `app.automation`) */
    automation?: string;
    /** The session this chat belongs to: that of the automation whose step keeps it (read only) */
    parent?: string;
    /** What this chat was started beside, on a page of its own */
    widget?: string;
    /** The App section this chat was started in (`agents`) */
    section?: string;
    projectId?: string;
    engineProjectId?: string;
    orgId?: string;
    projectFileIds?: string[];
    title: string;
    createdAt: number;
    updatedAt: number;
    model?: string;
    systemPrompt?: string;
}

export interface IChatStorageDriver {
    /**
     * Loads the lightweight sessions catalog for instant sidebar hydration.
     */
    loadSessionsIndex(): Promise<SessionsIndex | null>;

    /**
     * Saves or updates the sessions catalog index through the selected driver.
     */
    saveSessionsIndex(index: SessionsIndex): Promise<void>;

    /**
     * Loads individual session metadata.
     */
    loadSessionMetadata(sessionId: string): Promise<SessionMetadata | null>;

    /**
     * Saves individual session metadata.
     */
    saveSessionMetadata(sessionId: string, meta: SessionMetadata): Promise<void>;

    /**
     * Loads stored messages, optionally paging backward from the newest.
     */
    loadSessionMessages(sessionId: string, limit?: number, offset?: number): Promise<ChatMessage[]>;

    /**
     * Stores a message or updates the existing message with the same ID.
     */
    appendMessage(sessionId: string, message: ChatMessage): Promise<void>;

    /**
     * Replaces the complete message list. Callers must supply the entire session.
     */
    saveAllMessages(sessionId: string, messages: ChatMessage[]): Promise<void>;

    /**
     * Completely removes a session folder and all its assets.
     */
    deleteSession(sessionId: string, assertCurrent?: () => void): Promise<void>;

    /**
     * Stores an attachment and returns its Engine blob reference.
     */
    saveAsset(sessionId: string, fileName: string, data: Uint8Array | Blob): Promise<string>;

    /**
     * Resolves a stored attachment to a renderable URL.
     */
    resolveAssetUrl(sessionId: string, relativePath: string): Promise<string>;
}
