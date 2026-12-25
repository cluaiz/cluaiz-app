import type { SavedReply } from '../studio/types.ts';

export type InboxQueueFilter = 'needs_human' | 'mine' | 'ai' | 'closed';
export type InboxMode = 'ai' | 'handoff' | 'human';
export type InboxStatus = 'open' | 'waiting' | 'closed';
export type InboxComposerMode = 'reply' | 'note';

export const INBOX_FILTERS: ReadonlyArray<{ id: InboxQueueFilter; label: string }> = [
    { id: 'needs_human', label: 'Needs human' },
    { id: 'mine', label: 'Mine' },
    { id: 'ai', label: 'AI' },
    { id: 'closed', label: 'Closed' },
];

export interface InboxMessage {
    id: string;
    role: 'visitor' | 'ai' | 'operator' | 'note';
    author?: string;
    text: string;
    createdAt: string;
}

/** Matches `OperatorConversation` from cluaiz-widget/packages/extension/src/areas/engineClient.ts. */
export interface InboxConversationRow {
    sessionId: string;
    orgId?: string;
    widgetId: string;
    visitorId: string;
    mode: InboxMode;
    status: InboxStatus;
    assigneeUserId: string | null;
    assigneeName?: string | null;
    tags: string[];
    unreadOperatorCount: number;
    handoffRequestedAt: string | null;
    lastActivityAt: string;
    updatedAt: string;
    visitorName?: string | null;
    lastMessage?: string | null;
    phone?: string | null;
    email?: string | null;
    pageUrl?: string | null;
    earlierChats?: number;
    leadStage?: string | null;
    messages?: InboxMessage[];
    privateNotes?: InboxMessage[];
}

export type InboxDraftMap = Record<string, { reply: string; note: string }>;

export function getInboxDraft(
    drafts: InboxDraftMap,
    sessionId: string | null | undefined,
    mode: InboxComposerMode,
): string {
    if (!sessionId) return '';
    return drafts[sessionId]?.[mode] ?? '';
}

export function setInboxDraft(
    drafts: InboxDraftMap,
    sessionId: string | null | undefined,
    mode: InboxComposerMode,
    text: string,
): InboxDraftMap {
    if (!sessionId) return drafts;
    const prev = drafts[sessionId] ?? { reply: '', note: '' };
    return {
        ...drafts,
        [sessionId]: {
            ...prev,
            [mode]: text,
        },
    };
}

/** Keeps the currently open conversation pinned until the user picks another or it disappears. */
export function resolvePinnedSessionId(
    pinnedSessionId: string | null,
    allRows: readonly InboxConversationRow[],
    visibleRows: readonly InboxConversationRow[],
): string | null {
    if (pinnedSessionId && allRows.some(row => row.sessionId === pinnedSessionId)) {
        return pinnedSessionId;
    }
    return visibleRows[0]?.sessionId ?? null;
}

/** Orders visitor/AI/operator messages and private notes chronologically. */
export function orderInboxTimeline(
    messages: readonly InboxMessage[] = [],
    privateNotes: readonly InboxMessage[] = [],
): InboxMessage[] {
    return [...messages, ...privateNotes].sort((a, b) => {
        const ta = Date.parse(a.createdAt);
        const tb = Date.parse(b.createdAt);
        const na = Number.isFinite(ta) ? ta : 0;
        const nb = Number.isFinite(tb) ? tb : 0;
        if (na !== nb) return na - nb;
        return a.id.localeCompare(b.id);
    });
}

export function filterInboxConversations(
    rows: readonly InboxConversationRow[],
    filter: InboxQueueFilter,
    currentUserId: string,
    search = '',
): InboxConversationRow[] {
    const q = search.trim().toLowerCase();
    return rows.filter(row => {
        const matchesFilter =
            filter === 'closed'
                ? row.status === 'closed'
                : filter === 'needs_human'
                    ? row.status !== 'closed' && (row.mode === 'handoff' || (row.status === 'waiting' && !row.assigneeUserId))
                    : filter === 'mine'
                        ? row.status !== 'closed' && row.mode === 'human' && Boolean(currentUserId) && row.assigneeUserId === currentUserId
                        : row.status !== 'closed' && row.mode === 'ai' && row.status !== 'waiting';
        if (!matchesFilter) return false;
        if (!q) return true;
        return [row.visitorName, row.visitorId, row.lastMessage, row.email, row.phone, row.pageUrl, ...row.tags]
            .some(val => val?.toLowerCase().includes(q));
    });
}

export function canOperatorReply(
    row: InboxConversationRow | null | undefined,
    currentUserId: string,
): { allowed: boolean; reason: string } {
    if (!row) return { allowed: false, reason: 'Select a live visitor conversation to reply.' };
    if (row.status === 'closed') return { allowed: false, reason: 'This chat is closed.' };
    if (row.assigneeUserId && row.assigneeUserId !== currentUserId) {
        return {
            allowed: false,
            reason: `Claimed by somebody else (${row.assigneeName || row.assigneeUserId}). Only the assignee can reply.`,
        };
    }
    if (row.mode !== 'human' || !row.assigneeUserId) {
        return { allowed: false, reason: 'Claim this chat before sending a reply.' };
    }
    return { allowed: true, reason: '' };
}

export function claimConversationRow(
    row: InboxConversationRow,
    currentUserId: string,
    currentUserName?: string,
    nowIso = new Date().toISOString(),
): { ok: true; row: InboxConversationRow } | { ok: false; error: string } {
    if (!currentUserId) return { ok: false, error: 'Sign in required to claim a chat.' };
    if (row.status === 'closed') return { ok: false, error: 'Closed chats cannot be claimed.' };
    if (row.assigneeUserId && row.assigneeUserId !== currentUserId) {
        return { ok: false, error: `Claimed by somebody else (${row.assigneeName || row.assigneeUserId}).` };
    }
    return {
        ok: true,
        row: {
            ...row,
            mode: 'human',
            status: 'open',
            assigneeUserId: currentUserId,
            assigneeName: currentUserName ?? row.assigneeName ?? currentUserId,
            unreadOperatorCount: 0,
            updatedAt: nowIso,
        },
    };
}

export function releaseConversationRow(
    row: InboxConversationRow,
    currentUserId: string,
    nowIso = new Date().toISOString(),
): { ok: true; row: InboxConversationRow } | { ok: false; error: string } {
    if (row.assigneeUserId && row.assigneeUserId !== currentUserId) {
        return { ok: false, error: `Claimed by somebody else (${row.assigneeName || row.assigneeUserId}).` };
    }
    return {
        ok: true,
        row: {
            ...row,
            mode: 'ai',
            status: 'open',
            assigneeUserId: null,
            assigneeName: null,
            handoffRequestedAt: null,
            updatedAt: nowIso,
        },
    };
}

/** Sends a reply or private note for the exact conversation clicked; never clears draft when missing or failing. */
export async function sendInboxAction(params: {
    active: InboxConversationRow | null;
    mode: InboxComposerMode;
    draft: string;
    currentUserId: string;
    readOnly: boolean;
    onReply?: (sessionId: string, text: string) => void | Promise<void>;
    onAddNote?: (sessionId: string, text: string) => void | Promise<void>;
}): Promise<
    | { ok: true; sessionId: string; mode: InboxComposerMode }
    | { ok: false; error: string; keepDraft: true }
> {
    const { active, mode, draft, currentUserId, readOnly, onReply, onAddNote } = params;
    const text = draft.trim();
    if (readOnly) return { ok: false, error: 'Read-only access cannot send messages.', keepDraft: true };
    if (!active) return { ok: false, error: 'Select a conversation first.', keepDraft: true };
    if (!text) return { ok: false, error: 'Message text cannot be empty.', keepDraft: true };

    if (mode === 'note') {
        if (!onAddNote) {
            return { ok: false, error: 'Private note saving is not connected yet.', keepDraft: true };
        }
        try {
            await onAddNote(active.sessionId, text);
            return { ok: true, sessionId: active.sessionId, mode };
        } catch (err) {
            return {
                ok: false,
                error: err instanceof Error ? err.message : 'Could not save private note.',
                keepDraft: true,
            };
        }
    }

    const guard = canOperatorReply(active, currentUserId);
    if (!guard.allowed) {
        return { ok: false, error: guard.reason, keepDraft: true };
    }
    if (!onReply) {
        return { ok: false, error: 'Visitor reply transport is not connected yet.', keepDraft: true };
    }
    try {
        await onReply(active.sessionId, text);
        return { ok: true, sessionId: active.sessionId, mode };
    } catch (err) {
        return {
            ok: false,
            error: err instanceof Error ? err.message : 'Could not send reply.',
            keepDraft: true,
        };
    }
}

export function formatInboxTime(iso: string): string {
    const ms = Date.parse(iso);
    if (!Number.isFinite(ms) || ms <= 0) return '—';
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function insertSavedReplyText(draft: string, reply: Pick<SavedReply, 'body'>): string {
    const trimmed = draft.trimEnd();
    return trimmed ? `${trimmed}\n${reply.body}` : reply.body;
}
