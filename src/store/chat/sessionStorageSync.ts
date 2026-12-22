import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { SessionIndexItem, SessionMetadata, SessionsIndex } from '../../services/storage/types';
import type { ChatMessage, ChatSession } from './types';

/** Updates `saveErrors` map with a surfaced message when Engine persistence rejects. */
export const withSaveError = (saveErrors: Record<string, string>, sessionId: string, detail: string): Record<string, string> | null =>
    saveErrors[sessionId] === detail ? null : { ...saveErrors, [sessionId]: detail };

/** Clears a resolved `saveErrors` entry for one session when a subsequent write succeeds. */
export const withoutSaveError = (saveErrors: Record<string, string>, sessionId: string): Record<string, string> | null => {
    if (!(sessionId in saveErrors)) return null;
    const { [sessionId]: _removed, ...rest } = saveErrors;
    return rest;
};

/** Serializes non-incognito chat sessions and saves the index to storage. */
export const syncIndexToStorage = (sessions: Record<string, ChatSession>, activeId: string | null) => {
    const sessionList: SessionIndexItem[] = Object.values(sessions)
        .filter(s => !s.isIncognito)
        .map(s => {
            const lastMsg = s.messages && s.messages.length > 0 ? s.messages[s.messages.length - 1] : undefined;
            let preview = s.lastMessagePreview || '';
            if (lastMsg) {
                preview = lastMsg.text ? lastMsg.text.slice(0, 60) : (lastMsg.thinking ? lastMsg.thinking.slice(0, 40) : '');
            }
            return {
                id: s.id,
                extensionId: s.extensionId,
                automation: s.automation,
                projectId: s.projectId,
                engineProjectId: s.engineProjectId,
                projectFileIds: s.projectFileIds,
                title: s.title,
                createdAt: s.createdAt,
                updatedAt: s.updatedAt,
                messageCount: s.hasOlderMessages || !s.messages.length ? s.messageCount ?? s.messages.length : s.messages.length,
                lastMessagePreview: preview || undefined,
                tags: s.tags || [],
                pinned: Boolean(s.pinned),
                pinnedAt: s.pinnedAt,
                favourite: Boolean(s.favourite),
                archived: Boolean(s.archived),
                archivedAt: s.archivedAt,
                muted: Boolean(s.muted)
            };
        });

    const indexData: SessionsIndex = {
        version: 1,
        lastActiveSessionId: activeId,
        sessions: sessionList
    };

    chatStorageManager.saveSessionsIndex(indexData).catch(err => console.warn("[ChatStore] Failed to save session index:", err));
};

/** Persists metadata for a single non-incognito chat session. */
export const syncSessionMeta = (session: ChatSession) => {
    // Private chats are never written to storage
    if (session.isIncognito) return;
    chatStorageManager.saveSessionMetadata(session.id, {
        id: session.id,
        extensionId: session.extensionId,
        projectId: session.projectId,
        engineProjectId: session.engineProjectId,
        projectFileIds: session.projectFileIds,
        title: session.title,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt
    }).catch(err => console.warn("[ChatStore] Failed to save session metadata:", err));
};

/** Maps a stored index entry into an unhydrated ChatSession shell. */
export const sessionFromIndexItem = (s: SessionIndexItem): ChatSession => ({
    id: s.id,
    extensionId: s.extensionId,
    automation: s.automation,
    projectId: s.projectId,
    engineProjectId: s.engineProjectId,
    orgId: s.orgId,
    projectFileIds: s.projectFileIds,
    title: s.title,
    tags: Array.isArray(s.tags) ? s.tags : [],
    unread: 0,
    pinned: Boolean(s.pinned),
    pinnedAt: s.pinnedAt,
    favourite: Boolean(s.favourite),
    archived: Boolean(s.archived),
    archivedAt: s.archivedAt,
    muted: Boolean(s.muted),
    createdAt: s.createdAt || Date.now(),
    updatedAt: s.updatedAt || Date.now(),
    lastMessagePreview: s.lastMessagePreview,
    messageCount: s.messageCount,
    messages: [] // Loaded lazily on switchSession
});

/** Reconstructs a ChatSession from per-session metadata and an initial message page. */
export const sessionFromRecoveredPage = (
    id: string,
    meta: SessionMetadata | null,
    messages: ChatMessage[],
    total: number
): ChatSession => ({
    id,
    extensionId: meta?.extensionId,
    automation: meta?.automation,
    projectId: meta?.projectId,
    engineProjectId: meta?.engineProjectId,
    orgId: meta?.orgId,
    projectFileIds: meta?.projectFileIds,
    title: meta?.title ?? '',
    tags: [],
    unread: 0,
    pinned: false,
    favourite: false,
    archived: false,
    muted: false,
    createdAt: meta?.createdAt || Date.now(),
    updatedAt: meta?.updatedAt || Date.now(),
    messageCount: total,
    messages,
    hasOlderMessages: total > messages.length,
});

/** Per chat, the ids of messages the user deleted whose delete was not saved: still saved, never sent or saved back. */
const unsavedDeletes = new Map<string, Set<string>>();

/** Records ids whose delete failed, so requests and a replacing retry leave them out. */
export function rememberUnsavedDeletes(sessionId: string, ids: string[]): void {
    const set = unsavedDeletes.get(sessionId) ?? new Set<string>();
    for (const id of ids) set.add(id);
    unsavedDeletes.set(sessionId, set);
}

/** Forgets them after a replacing save went through (it removed them from the saved chat). */
export function forgetUnsavedDeletes(sessionId: string): void {
    unsavedDeletes.delete(sessionId);
}

const CHANGED = 'Saved chat messages changed while loading; reopen the chat before sending.';

/**
 * Every message of a chat for a request or a replacing save. The Engine logs a chat's messages by
 * position and every request sends the whole chat, so a reopened chat (only its newest page loaded)
 * would shift every position, and a replacing save of the page alone would delete the older ones.
 * The saved messages older than the loaded page come from `olderMessages` (read once per chat, kept
 * by the storage manager); the chat view keeps its page. Saved messages whose delete failed are left
 * out. When the join point cannot be found the call fails instead of returning a shorter chat.
 */
export async function historyWithOlderSaved(sessionId: string, current: () => ChatSession | undefined): Promise<ChatMessage[]> {
    const session = current();
    if (!session) return [];
    if (!session.hasOlderMessages) return session.messages;
    const deleted = unsavedDeletes.get(sessionId);
    const kept = (messages: ChatMessage[]) => deleted ? messages.filter(message => !deleted.has(message.id)) : messages;
    // Every loaded message was deleted: the saved chat itself is the chat
    if (!session.messages.length) return kept(await chatStorageManager.loadSessionMessages(sessionId));
    const anchor = session.messages[0].id;
    const prefix = await chatStorageManager.olderMessages(sessionId, anchor, session.messages.length);
    if (!prefix) throw new Error(CHANGED);
    // Older pages may have loaded meanwhile: join at the first message loaded now
    const loaded = current()?.messages ?? [];
    const at = loaded.findIndex(message => message.id === anchor);
    if (at < 0) throw new Error(CHANGED);
    return [...kept(prefix.slice(0, prefix.length - at)), ...loaded];
}
