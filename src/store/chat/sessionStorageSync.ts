import { chatStorageManager } from '../../services/storage/ChatStorageManager';
import { SessionIndexItem, SessionMetadata, SessionsIndex } from '../../services/storage/types';
import type { ChatMessage, ChatSession, ChatStore } from './types';
import { deletingIds, isUnsaved, unsavedMessages, withoutDeleted, writesOver } from './pendingWrites';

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
                // An answer without words yet shows the question, as the list does while the chat is open
                preview = (lastMsg.text || [...s.messages].reverse().find(message => message.sender === 'user')?.text || '').slice(0, 60);
            }
            return {
                id: s.id,
                extensionId: s.extensionId,
                automation: s.automation,
                widget: s.widget,
                section: s.section,
                projectId: s.projectId,
                engineProjectId: s.engineProjectId,
                projectFileIds: s.projectFileIds,
                title: s.title,
                createdAt: s.createdAt,
                updatedAt: s.updatedAt,
                // Unknown stays unknown: a 0 for a chat that was never opened would hide it from the lists
                messageCount: s.hasOlderMessages || !s.messages.length ? s.messageCount : s.messages.length,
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
        widget: session.widget,
        section: session.section,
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
    parent: s.parent,
    widget: s.widget,
    section: s.section,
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
    parent: meta?.parent,
    widget: meta?.widget,
    section: meta?.section,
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

/** The message is one the store saves (a user message with content, a non-empty assistant turn, an agent's result). The card of an agent at work (`isStartRow`) is none. */
const persisted = (m: ChatMessage) => m.sender === 'user' ? Boolean(m.text || m.attachments?.length || m.parts?.length)
    : m.sender === 'job' ? Boolean(m.text) && !m.id.startsWith('job-start:') : m.sender === 'assistant' && Boolean(m.text || m.thinking || m.toolCalls?.length);

/** The saved chat with the in-memory copies laid over it: loaded versions win, memory-only messages follow. */
export function withMemory(saved: ChatMessage[], memory: ChatMessage[]): ChatMessage[] {
    const loaded = new Map(memory.map(m => [m.id, m]));
    const ids = new Set(saved.map(m => m.id));
    return [...saved.map(m => loaded.get(m.id) ?? m), ...memory.filter(m => !ids.has(m.id))];
}

/**
 * The newest page of a chat. Until the first save has gone through, the saved chat has the Engine's own copies of the
 * questions and answers of this window; shown as rows, they would be saved next to them. So the known rows are shown.
 */
export async function savedPage(sessionId: string, size: number): Promise<{ messages: ChatMessage[]; total: number }> {
    // What is on its way may be the first save, or fail and be remembered
    if (chatStorageManager.knownMessages(sessionId)) await writesOver(sessionId);
    const messages = chatStorageManager.knownRows(sessionId);
    return messages ? { messages, total: messages.length } : chatStorageManager.loadSessionPage(sessionId, size);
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
    const known = chatStorageManager.knownMessages(sessionId);
    if (known) return withMemory(withMemory(kept(known), unsavedMessages(sessionId)), session.messages);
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
/** Each page overlaps the messages next to it by this many; the pages are joined by id, so a miscount or a message
 *  saved between two reads never shows a message twice */
const OVERLAP = 3;

/** `older` placed before `newer`, each message once (a message in both keeps its place in `newer`) */
const joinPages = (older: ChatMessage[], newer: ChatMessage[]) => {
    const seen = new Set(newer.map(message => message.id));
    return [...older.filter(message => !seen.has(message.id) && (seen.add(message.id), true)), ...newer];
};

/**
 * Loads the next older page into the chat view. Its position counts only the loaded messages that are saved
 * (counted low: an empty answer still streaming or a message whose save failed is not in the saved chat), and
 * the page starts `OVERLAP` messages earlier; messages already loaded are taken once.
 * Positions count from the newest saved message, so a message saved or deleted while the pages are read moves
 * them by the change of `total`: a later read moves with it and overlaps the earlier one, never skipping a message.
 */
export async function loadOlderPage(sessionId: string, size: number, get: () => ChatStore,
    set: (change: (state: ChatStore) => Partial<ChatStore>) => void): Promise<void> {
    const session = get().sessions[sessionId];
    if (!session?.hasOlderMessages || loadingOlder.has(sessionId)) return;
    loadingOlder.add(sessionId);
    try {
        if (chatStorageManager.knownMessages(sessionId)) await writesOver(sessionId);
        // The known rows are the whole chat, and the saved ones have moved with the request
        const known = chatStorageManager.knownRows(sessionId);
        if (known) {
            set(state => {
                const current = state.sessions[sessionId];
                return current ? { sessions: { ...state.sessions, [sessionId]: { ...current, messages: withMemory(known, current.messages), hasOlderMessages: false } } } : state;
            });
            return;
        }
        // Deletes running or failed now stay out of this read even when a retry finishes them meanwhile
        const gone = deletingIds(sessionId);
        const kept = (list: ChatMessage[]) => withoutDeleted(sessionId, list).filter(message => !gone.has(message.id));
        const saved = session.messages.filter(m => persisted(m) && !isUnsaved(sessionId, m.id)).length;
        const loaded = new Set(session.messages.map(message => message.id));
        const fresh = (list: ChatMessage[]) => kept(list).filter(message => !loaded.has(message.id)).length;
        let offset = Math.max(0, saved - OVERLAP);
        const first = await chatStorageManager.loadSessionPage(sessionId, size + saved - offset, offset);
        let messages = joinPages(first.messages, []);
        let total = first.total;
        // The oldest position read so far, from the newest message
        let reached = offset + first.messages.length;
        // The page must reach the oldest loaded saved message (it starts OVERLAP inside it). When it does not, positions
        // moved since the chat was loaded (another window deleted or saved messages): the saved chat is read whole and
        // everything older than the loaded messages is taken, so no message is skipped for good
        const oldest = session.messages.find(m => persisted(m) && !isUnsaved(sessionId, m.id))?.id;
        if (oldest && offset > 0 && !first.messages.some(message => message.id === oldest)) {
            const all = await chatStorageManager.loadSessionMessages(sessionId);
            const at = all.findIndex(message => loaded.has(message.id));
            messages = joinPages(at < 0 ? all : all.slice(0, at), []);
            reached = total = all.length;
        }
        // Counted too low (saved messages persisted() does not count, or deletes still running or failed): the page
        // brings fewer new messages than a page. The next older pages are added until it does or the start is reached,
        // so a scroll always brings a page; each starts OVERLAP messages inside the last one, moved by what was saved
        // or deleted since, and is joined by id.
        let rereads = 0;
        while (messages.length && reached < total && fresh(messages) < size) {
            const from = Math.max(0, reached - OVERLAP);
            const older = await chatStorageManager.loadSessionPage(sessionId, size + OVERLAP, from);
            // Messages saved meanwhile move the oldest one read further from the newest; deleted ones move it closer
            reached = Math.max(0, reached + older.total - total);
            total = older.total;
            // Moved closer than the overlap: this read may have skipped messages; read again from the moved place
            if (from > reached && rereads++ < 3) continue;
            if (!older.messages.length) break;
            messages = joinPages(older.messages, messages);
            reached = from + older.messages.length;
        }
        offset = reached;
        set(state => {
            const current = state.sessions[sessionId];
            if (!current || current.messages !== session.messages) return state;
            // Only messages older than the loaded ones go on top: one saved meanwhile by another window can come after
            // the loaded messages in the read (with few loaded, the page starts at the newest) and is not put above them
            const ids = new Set(current.messages.map(message => message.id));
            const edge = messages.findIndex(message => ids.has(message.id));
            const combined = joinPages(kept(edge < 0 ? messages : messages.slice(0, edge)), current.messages);
            return { sessions: { ...state.sessions, [sessionId]: {
                ...current, messages: combined, hasOlderMessages: messages.length > 0 && offset < total,
            } } };
        });
    } finally { loadingOlder.delete(sessionId); }
}
