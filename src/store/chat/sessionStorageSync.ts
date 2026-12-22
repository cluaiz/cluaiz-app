import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { SessionIndexItem, SessionMetadata, SessionsIndex } from '../../services/storage/types';
import type { ChatMessage, ChatSession, ChatStore } from './types';
import { isUnsaved, withoutDeleted } from './pendingWrites';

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


const CHANGED = 'Saved chat messages changed while loading; reopen the chat before sending.';

/** The message is one the store saves (a user message with content, a non-empty assistant turn). */
const persisted = (m: ChatMessage) => m.sender === 'user' ? Boolean(m.text || m.attachments?.length || m.parts?.length)
    : m.sender === 'assistant' && Boolean(m.text || m.thinking || m.toolCalls?.length);

/** The saved chat with the in-memory copies laid over it: loaded versions win, memory-only messages follow. */
function withMemory(saved: ChatMessage[], memory: ChatMessage[]): ChatMessage[] {
    const loaded = new Map(memory.map(m => [m.id, m]));
    const ids = new Set(saved.map(m => m.id));
    return [...saved.map(m => loaded.get(m.id) ?? m), ...memory.filter(m => !ids.has(m.id))];
}

/**
 * Every message of a chat for a request. The Engine logs a chat's messages by position and every
 * request sends the whole chat, so a reopened chat (only its newest page loaded) would shift every
 * position. A new chat (`hasOlderMessages` false) is complete in memory. A chat whose saved page never
 * loaded (`hasOlderMessages` unset), or whose loaded messages are all unsaved, is read whole; a failed
 * read fails the call. Otherwise the saved messages older than the first loaded saved message come from
 * `olderMessages` (read once per chat, kept by the storage manager); when that message's own save
 * failed meanwhile, the saved chat is read whole. Messages whose delete is running or failed are left
 * out. When the join point is gone otherwise, the call fails instead of returning a shorter chat.
 */
export async function historyWithOlderSaved(sessionId: string, current: () => ChatSession | undefined): Promise<ChatMessage[]> {
    const session = current();
    if (!session) return [];
    if (session.isIncognito || session.hasOlderMessages === false) return session.messages;
    const kept = (messages: ChatMessage[]) => withoutDeleted(sessionId, messages);
    const anchor = session.hasOlderMessages ? session.messages.find(m => m.id && persisted(m) && !isUnsaved(sessionId, m.id))?.id : undefined;
    const whole = async () => withMemory(kept(await chatStorageManager.loadSessionMessages(sessionId)), current()?.messages ?? []);
    if (!anchor) return whole();
    const prefix = await chatStorageManager.olderMessages(sessionId, anchor, session.messages.length);
    // Older pages may have loaded meanwhile: they are in both lists
    const loaded = current()?.messages ?? [];
    // The join point's own save failed meanwhile (a prompt sent after every loaded message was deleted): read whole
    if (!prefix && isUnsaved(sessionId, anchor)) return whole();
    if (!prefix || !loaded.some(message => message.id === anchor)) throw new Error(CHANGED);
    const ids = new Set(loaded.map(m => m.id));
    return [...kept(prefix).filter(m => !ids.has(m.id)), ...loaded];
}

const loadingOlder = new Set<string>();
/** Older pages overlap the loaded messages by this many, joined by id, so a miscount cannot skip a saved message */
const OVERLAP = 3;

/**
 * Loads the next older page into the chat view. Its position counts only the loaded messages that are saved
 * (counted low: an empty answer still streaming or a message whose save failed is not in the saved chat), and
 * the page starts `OVERLAP` messages earlier; messages already loaded are taken once.
 */
export async function loadOlderPage(sessionId: string, size: number, get: () => ChatStore,
    set: (change: (state: ChatStore) => Partial<ChatStore>) => void): Promise<void> {
    const session = get().sessions[sessionId];
    if (!session?.hasOlderMessages || loadingOlder.has(sessionId)) return;
    loadingOlder.add(sessionId);
    try {
        const saved = session.messages.filter(m => persisted(m) && !isUnsaved(sessionId, m.id)).length;
        const loaded = new Set(session.messages.map(message => message.id));
        const fresh = (list: ChatMessage[]) => withoutDeleted(sessionId, list).filter(message => !loaded.has(message.id)).length;
        let offset = Math.max(0, saved - OVERLAP);
        let { messages, total } = await chatStorageManager.loadSessionPage(sessionId, size + saved - offset, offset);
        // Counted too low (saved messages persisted() does not count, or deletes still running or failed): the page
        // brings fewer new messages than a page. The next older pages are added until it does or the start is reached,
        // so a scroll always brings a page; each page is the one right before the last, so nothing is skipped.
        let read = messages.length;
        while (messages.length && offset + read < total && fresh(messages) < size) {
            const older = await chatStorageManager.loadSessionPage(sessionId, size, offset + read);
            if (!older.messages.length) break;
            messages = [...older.messages, ...messages];
            read += older.messages.length;
            total = older.total;
        }
        set(state => {
            const current = state.sessions[sessionId];
            if (!current || current.messages !== session.messages) return state;
            const seen = new Set(current.messages.map(message => message.id));
            const combined = [...withoutDeleted(sessionId, messages).filter(message => !seen.has(message.id)), ...current.messages];
            return { sessions: { ...state.sessions, [sessionId]: {
                ...current, messages: combined, hasOlderMessages: messages.length > 0 && offset + read < total,
            } } };
        });
    } finally { loadingOlder.delete(sessionId); }
}
