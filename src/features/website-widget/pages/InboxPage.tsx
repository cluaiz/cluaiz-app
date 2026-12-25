import { useEffect, useMemo, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { SavedReply } from '../studio/types';
import { leadStageLabel } from './leadsLogic';
import {
    INBOX_FILTERS,
    canOperatorReply,
    claimConversationRow,
    filterInboxConversations,
    formatInboxTime,
    getInboxDraft,
    insertSavedReplyText,
    orderInboxTimeline,
    releaseConversationRow,
    resolvePinnedSessionId,
    sendInboxAction,
    setInboxDraft,
    type InboxComposerMode,
    type InboxConversationRow,
    type InboxDraftMap,
    type InboxQueueFilter,
} from './inboxLogic';

export function InboxPage({
    projectName,
    currentUserId = '',
    currentUserName,
    conversations = [],
    initialSelectedSessionId,
    replies = [],
    readOnly = false,
    onOpenProjectChats,
    onOpenStudio,
    onClaim,
    onRelease,
    onReply,
    onAddNote,
    onSaveReplies,
}: {
    projectName?: string;
    currentUserId?: string;
    currentUserName?: string;
    conversations?: readonly InboxConversationRow[];
    initialSelectedSessionId?: string | null;
    replies?: readonly SavedReply[];
    readOnly?: boolean;
    onOpenProjectChats?: () => void;
    onOpenStudio: () => void;
    onClaim?: (next: InboxConversationRow) => void | Promise<void>;
    onRelease?: (next: InboxConversationRow) => void | Promise<void>;
    onReply?: (sessionId: string, text: string) => void | Promise<void>;
    onAddNote?: (sessionId: string, text: string) => void | Promise<void>;
    onSaveReplies?: (next: SavedReply[]) => void | Promise<void>;
}) {
    const [filter, setFilter] = useState<InboxQueueFilter>('needs_human');
    const [search, setSearch] = useState('');
    const [pinnedId, setPinnedId] = useState<string | null>(initialSelectedSessionId ?? null);
    const [composerMode, setComposerMode] = useState<InboxComposerMode>('reply');
    const [drafts, setDrafts] = useState<InboxDraftMap>({});
    const [actionError, setActionError] = useState('');
    const [savedNotice, setSavedNotice] = useState('');
    const [savedError, setSavedError] = useState('');
    const [busyAction, setBusyAction] = useState(false);
    const [manageRepliesOpen, setManageRepliesOpen] = useState(false);
    const [replyTitle, setReplyTitle] = useState('');
    const [replyBody, setReplyBody] = useState('');
    const [editingReplyId, setEditingReplyId] = useState<string | null>(null);

    const visibleRows = useMemo(
        () => filterInboxConversations(conversations, filter, currentUserId, search),
        [conversations, filter, currentUserId, search],
    );

    const resolvedId = useMemo(
        () => resolvePinnedSessionId(pinnedId, conversations, visibleRows),
        [pinnedId, conversations, visibleRows],
    );

    // Pin whichever chat is currently open so arriving/reordered rows never swap it under the operator.
    useEffect(() => {
        if (resolvedId !== pinnedId) setPinnedId(resolvedId);
    }, [resolvedId, pinnedId]);

    const active = useMemo(
        () => (resolvedId ? conversations.find(row => row.sessionId === resolvedId) ?? null : null),
        [conversations, resolvedId],
    );

    const activeDraft = getInboxDraft(drafts, active?.sessionId, composerMode);
    const updateActiveDraft = (updater: string | ((curr: string) => string)) => {
        if (!active) return;
        const targetId = active.sessionId;
        const targetMode = composerMode;
        setDrafts(curr => {
            const currentText = getInboxDraft(curr, targetId, targetMode);
            const nextText = typeof updater === 'function' ? updater(currentText) : updater;
            return setInboxDraft(curr, targetId, targetMode, nextText);
        });
    };

    const replyGuard = canOperatorReply(active, currentUserId);
    const claimedByOther = Boolean(active?.assigneeUserId && active.assigneeUserId !== currentUserId);
    const hasActiveHandler = composerMode === 'note' ? Boolean(onAddNote) : Boolean(onReply);
    const sendDisabledReason =
        !active
            ? ''
            : composerMode === 'reply' && !replyGuard.allowed
                ? replyGuard.reason
                : !hasActiveHandler
                    ? (composerMode === 'note'
                        ? 'Private note saving is not connected yet.'
                        : 'Visitor reply transport is not connected yet.')
                    : '';

    const canClaim = Boolean(active && onClaim && !readOnly && !busyAction && active.status !== 'closed' && !claimedByOther && active.assigneeUserId !== currentUserId);
    const canRelease = Boolean(active && onRelease && !readOnly && !busyAction && active.mode === 'human' && !claimedByOther);
    const timeline = useMemo(
        () => orderInboxTimeline(active?.messages ?? [], active?.privateNotes ?? []),
        [active?.messages, active?.privateNotes],
    );

    const filterItems = INBOX_FILTERS.map(item => ({
        id: item.id,
        label: item.label,
        badge: filterInboxConversations(conversations, item.id, currentUserId).length,
    }));

    const handleClaim = async () => {
        const target = active;
        if (!target) return;
        if (!onClaim) {
            setActionError('Claiming conversations is not connected yet.');
            return;
        }
        const result = claimConversationRow(target, currentUserId, currentUserName);
        if (!result.ok) {
            setActionError(result.error);
            return;
        }
        setBusyAction(true);
        setActionError('');
        try {
            await onClaim(result.row);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Could not claim this conversation.');
        } finally {
            setBusyAction(false);
        }
    };

    const handleRelease = async () => {
        const target = active;
        if (!target) return;
        if (!onRelease) {
            setActionError('Releasing conversations is not connected yet.');
            return;
        }
        const result = releaseConversationRow(target, currentUserId);
        if (!result.ok) {
            setActionError(result.error);
            return;
        }
        setBusyAction(true);
        setActionError('');
        try {
            await onRelease(result.row);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : 'Could not release this conversation.');
        } finally {
            setBusyAction(false);
        }
    };

    const handleSend = async () => {
        const target = active;
        const targetMode = composerMode;
        const textToSend = getInboxDraft(drafts, target?.sessionId, targetMode);
        setBusyAction(true);
        try {
            const outcome = await sendInboxAction({
                active: target,
                mode: targetMode,
                draft: textToSend,
                currentUserId,
                readOnly,
                onReply,
                onAddNote,
            });
            if (!outcome.ok) {
                setActionError(outcome.error);
                return;
            }
            setActionError('');
            setDrafts(curr => setInboxDraft(curr, outcome.sessionId, outcome.mode, ''));
        } finally {
            setBusyAction(false);
        }
    };

    const submitSavedReply = async () => {
        if (readOnly) return;
        if (!onSaveReplies) {
            setSavedError('Saving replies is not connected yet.');
            return;
        }
        const cleanTitle = replyTitle.trim();
        const cleanBody = replyBody.trim();
        if (!cleanTitle || !cleanBody) return;
        const now = new Date().toISOString();
        const next = editingReplyId
            ? replies.map(r => (r.id === editingReplyId ? { ...r, title: cleanTitle, body: cleanBody, updatedAt: now } : r))
            : [{ id: `rep-${Date.now()}`, title: cleanTitle, body: cleanBody, updatedAt: now }, ...replies];
        setSavedError('');
        try {
            await onSaveReplies(next);
            setEditingReplyId(null);
            setReplyTitle('');
            setReplyBody('');
            setSavedNotice(editingReplyId ? 'Saved reply updated.' : 'Saved reply added.');
        } catch (err) {
            setSavedNotice('');
            setSavedError(err instanceof Error ? err.message : 'Could not save reply.');
        }
    };

    const removeSavedReply = async (id: string) => {
        if (readOnly) return;
        if (!onSaveReplies) {
            setSavedError('Saving replies is not connected yet.');
            return;
        }
        setSavedError('');
        try {
            await onSaveReplies(replies.filter(r => r.id !== id));
            if (editingReplyId === id) {
                setEditingReplyId(null);
                setReplyTitle('');
                setReplyBody('');
            }
            setSavedNotice('Saved reply removed.');
        } catch (err) {
            setSavedNotice('');
            setSavedError(err instanceof Error ? err.message : 'Could not remove saved reply.');
        }
    };

    return (
        <div className="grid min-h-[34rem] gap-md lg:grid-cols-[18rem_minmax(0,1fr)_17rem]">
            {/* Left pane: Queue & filters */}
            <Card padding="sm" className="flex min-w-0 flex-col gap-md">
                <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">Conversations</span>
                    <Badge tone="neutral" size="sm">{conversations.length}</Badge>
                </div>
                <Input
                    sizeVariant="sm"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search visitors…"
                    aria-label="Search conversations"
                />
                <div className="overflow-x-auto">
                    <Tabs
                        variant="pill"
                        size="sm"
                        value={filter}
                        onChange={val => setFilter(val as InboxQueueFilter)}
                        aria-label="Conversation queue filters"
                        items={filterItems}
                    />
                </div>
                {visibleRows.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center rounded-lg bg-[var(--bg-primary)] p-lg text-center">
                        <Icons.Inbox size={20} className="mb-sm text-[var(--text-muted)]" aria-hidden="true" />
                        <p className="text-xs font-medium text-[var(--text-primary)]">
                            {conversations.length === 0 ? 'No live visitor chats' : 'No chats in this filter'}
                        </p>
                        <p className="mt-xs text-xs text-[var(--text-muted)]">
                            {search.trim()
                                ? 'No match for this search.'
                                : conversations.length === 0
                                    ? 'Live website chats appear here once the Engine widgets.* extension is connected.'
                                    : 'Switch filters above to see other conversations.'}
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-1 flex-col gap-xs overflow-y-auto" role="listbox" aria-label="Conversation list">
                        {visibleRows.map(row => {
                            const selected = active?.sessionId === row.sessionId;
                            return (
                                <button
                                    key={row.sessionId}
                                    type="button"
                                    role="option"
                                    aria-selected={selected}
                                    onClick={() => { setPinnedId(row.sessionId); setActionError(''); }}
                                    className={`state-layer flex w-full cursor-pointer flex-col gap-xs rounded-lg p-sm text-left ${
                                        selected ? 'bg-[var(--state-selected)]' : 'bg-[var(--bg-primary)]'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-xs">
                                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                                            {row.visitorName || row.visitorId}
                                        </span>
                                        <span className="shrink-0 text-xs text-[var(--text-muted)]">
                                            {formatInboxTime(row.lastActivityAt)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-xs">
                                        <span className="truncate text-xs text-[var(--text-secondary)]">
                                            {row.lastMessage || 'No messages yet'}
                                        </span>
                                        {row.unreadOperatorCount > 0 && (
                                            <Badge tone="accent" size="sm">{row.unreadOperatorCount}</Badge>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}
            </Card>

            {/* Center pane: Active thread, separate reply/note drafts & saved replies */}
            <Card padding="md" className="flex min-w-0 flex-col justify-between gap-md">
                <CardHeader
                    actions={
                        <div className="flex flex-wrap items-center gap-xs">
                            <Button variant="outline" size="sm" disabled={!canClaim} onClick={() => void handleClaim()}>
                                Claim
                            </Button>
                            <Button variant="outline" size="sm" disabled={!canRelease} onClick={() => void handleRelease()}>
                                Release to AI
                            </Button>
                        </div>
                    }
                >
                    <CardTitle>{active ? (active.visitorName || active.visitorId) : 'Operator handover inbox'}</CardTitle>
                    <CardDescription>
                        {active
                            ? `Mode: ${active.mode} · Status: ${active.status}`
                            : 'Visitor conversations appear here for human takeover, AI return, private notes, and saved replies.'}
                    </CardDescription>
                </CardHeader>

                {!active ? (
                    <CardContent className="flex flex-1 flex-col items-center justify-center gap-md rounded-lg bg-[var(--bg-primary)] p-xl text-center">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                            <Icons.MessageSquare size={18} aria-hidden="true" />
                        </div>
                        <div className="max-w-md space-y-xs">
                            <p className="text-base font-semibold text-[var(--text-primary)]">
                                Widget visitor transport is not connected
                            </p>
                            <p className="text-sm text-[var(--text-secondary)]">
                                Live website chats and human handovers run through the closed <code>widgets.*</code> Engine extension. No placeholder conversations are shown here.
                            </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-sm">
                            <Button size="sm" onClick={onOpenStudio}>Test chat window in Studio</Button>
                            {projectName && onOpenProjectChats && (
                                <Button variant="outline" size="sm" onClick={onOpenProjectChats}>
                                    Open {projectName} chats
                                </Button>
                            )}
                        </div>
                    </CardContent>
                ) : (
                    <CardContent className="flex flex-1 flex-col gap-sm overflow-y-auto rounded-lg bg-[var(--bg-primary)] p-md">
                        {timeline.length === 0 ? (
                            <p className="text-center text-xs text-[var(--text-muted)]">No messages loaded for this conversation.</p>
                        ) : (
                            timeline.map(msg => (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col gap-xs rounded-lg p-sm text-xs ${
                                        msg.role === 'note'
                                            ? 'border border-[var(--status-warning)]/40 bg-[var(--bg-secondary)]'
                                            : msg.role === 'operator'
                                                ? 'ml-auto max-w-[85%] bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                                : 'mr-auto max-w-[85%] bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-sm">
                                        <span className="font-semibold opacity-80">
                                            {msg.role === 'note' ? 'Private note' : msg.author || msg.role}
                                        </span>
                                        <span className="opacity-65">{formatInboxTime(msg.createdAt)}</span>
                                    </div>
                                    <span>{msg.text}</span>
                                </div>
                            ))
                        )}
                    </CardContent>
                )}

                <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-primary)] p-sm">
                    <div className="flex flex-wrap items-center justify-between gap-xs">
                        <Tabs
                            variant="pill"
                            size="sm"
                            value={composerMode}
                            onChange={val => { setComposerMode(val as InboxComposerMode); setActionError(''); }}
                            aria-label="Composer mode"
                            items={[
                                { id: 'reply', label: 'Reply' },
                                { id: 'note', label: 'Private note' },
                            ]}
                        />
                        <div className="flex flex-wrap items-center gap-xs">
                            <Dropdown
                                trigger={
                                    <Button variant="outline" size="sm" disabled={replies.length === 0 || !active}>
                                        <Icons.Reply size={13} aria-hidden="true" /> Insert reply ({replies.length})
                                    </Button>
                                }
                                align="end"
                                popupRole="menu"
                                panelClassName="w-72 p-xs"
                            >
                                <div className="flex flex-col gap-xs">
                                    {replies.map(r => (
                                        <button
                                            key={r.id}
                                            type="button"
                                            className="state-layer flex w-full cursor-pointer flex-col rounded-md p-sm text-left"
                                            onClick={() => updateActiveDraft(curr => insertSavedReplyText(curr, r))}
                                        >
                                            <span className="text-xs font-semibold text-[var(--text-primary)]">{r.title}</span>
                                            <span className="truncate text-xs text-[var(--text-secondary)]">{r.body}</span>
                                        </button>
                                    ))}
                                </div>
                            </Dropdown>
                            <Button
                                variant="ghost"
                                size="sm"
                                aria-expanded={manageRepliesOpen}
                                onClick={() => setManageRepliesOpen(v => !v)}
                            >
                                Saved replies
                            </Button>
                        </div>
                    </div>

                    {sendDisabledReason && (
                        <div className="flex items-center gap-xs text-xs text-[var(--text-muted)]">
                            <Icons.Lock size={13} aria-hidden="true" />
                            <span>{sendDisabledReason}</span>
                        </div>
                    )}
                    {actionError && <p role="alert" className="text-xs text-[var(--status-error)]">{actionError}</p>}

                    <div className="flex items-end gap-sm">
                        <div className="min-w-0 flex-1">
                            <TextArea
                                sizeVariant="sm"
                                rows={2}
                                value={activeDraft}
                                disabled={readOnly || !active || !hasActiveHandler || (composerMode === 'reply' && !replyGuard.allowed)}
                                onChange={e => updateActiveDraft(e.target.value)}
                                placeholder={composerMode === 'note' ? 'Add a private internal note…' : 'Write a reply…'}
                                aria-label={composerMode === 'note' ? 'Private note' : 'Reply message'}
                            />
                        </div>
                        <Button
                            size="sm"
                            disabled={readOnly || busyAction || !active || !hasActiveHandler || !activeDraft.trim() || (composerMode === 'reply' && !replyGuard.allowed)}
                            onClick={() => void handleSend()}
                        >
                            {composerMode === 'note' ? 'Add note' : 'Send'}
                        </Button>
                    </div>

                    {manageRepliesOpen && (
                        <div className="flex flex-col gap-sm border-t border-[var(--border-color)] pt-sm">
                            <div className="flex items-center justify-between gap-sm">
                                <span className="text-xs font-semibold text-[var(--text-primary)]">Saved replies ({replies.length})</span>
                                {savedNotice && <span role="status" className="text-xs text-[var(--text-secondary)]">{savedNotice}</span>}
                            </div>
                            {savedError && <p role="alert" className="text-xs text-[var(--status-error)]">{savedError}</p>}
                            {replies.length === 0 ? (
                                <p className="text-xs text-[var(--text-muted)]">No saved replies yet.</p>
                            ) : (
                                <div className="flex max-h-40 flex-col gap-xs overflow-y-auto">
                                    {replies.map(r => (
                                        <div key={r.id} className="flex items-start justify-between gap-sm rounded-md bg-[var(--bg-secondary)] p-xs">
                                            <div className="min-w-0 flex-1">
                                                <div className="text-xs font-medium text-[var(--text-primary)]">{r.title}</div>
                                                <div className="truncate text-xs text-[var(--text-secondary)]">{r.body}</div>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-xs">
                                                <Button variant="ghost" size="sm" disabled={!active} onClick={() => updateActiveDraft(curr => insertSavedReplyText(curr, r))}>
                                                    Insert
                                                </Button>
                                                {!readOnly && onSaveReplies && (
                                                    <>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            aria-label={`Edit ${r.title}`}
                                                            onClick={() => { setEditingReplyId(r.id); setReplyTitle(r.title); setReplyBody(r.body); }}
                                                        >
                                                            <Icons.Pencil size={13} aria-hidden="true" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            aria-label={`Delete ${r.title}`}
                                                            onClick={() => void removeSavedReply(r.id)}
                                                        >
                                                            <Icons.Trash2 size={13} aria-hidden="true" />
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {!readOnly && onSaveReplies && (
                                <div className="grid gap-xs sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
                                    <Input
                                        sizeVariant="sm"
                                        value={replyTitle}
                                        onChange={e => setReplyTitle(e.target.value)}
                                        placeholder="Reply title"
                                        aria-label="Saved reply title"
                                    />
                                    <Input
                                        sizeVariant="sm"
                                        value={replyBody}
                                        onChange={e => setReplyBody(e.target.value)}
                                        placeholder="Reply text"
                                        aria-label="Saved reply text"
                                    />
                                    <Button size="sm" disabled={!replyTitle.trim() || !replyBody.trim()} onClick={() => void submitSavedReply()}>
                                        {editingReplyId ? 'Update' : 'Save'}
                                    </Button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </Card>

            {/* Right pane: Visitor & CRM context */}
            <Card padding="sm" className="flex min-w-0 flex-col gap-md">
                <span className="text-sm font-semibold text-[var(--text-primary)]">Visitor & lead</span>
                <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-primary)] p-md text-xs">
                    <div className="flex items-center justify-between gap-sm text-[var(--text-secondary)]">
                        <span>Phone</span>
                        <span className="truncate text-[var(--text-primary)]">{active?.phone || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-sm text-[var(--text-secondary)]">
                        <span>Email</span>
                        <span className="truncate text-[var(--text-primary)]">{active?.email || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-sm text-[var(--text-secondary)]">
                        <span>Page</span>
                        <span className="truncate text-[var(--text-primary)]">{active?.pageUrl || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-sm text-[var(--text-secondary)]">
                        <span>Earlier chats</span>
                        <span className="text-[var(--text-primary)]">{active ? (active.earlierChats ?? 0) : '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-sm text-[var(--text-secondary)]">
                        <span>Lead stage</span>
                        <span className="text-[var(--text-primary)]">{active?.leadStage ? leadStageLabel(active.leadStage) : '—'}</span>
                    </div>
                    <div className="flex items-center justify-between gap-sm text-[var(--text-secondary)]">
                        <span>Handled by</span>
                        <span className="truncate text-[var(--text-primary)]">
                            {active ? (active.assigneeName || active.assigneeUserId || (active.mode === 'ai' ? 'AI' : 'Unassigned')) : '—'}
                        </span>
                    </div>
                </div>
                <div className="flex flex-col gap-xs rounded-lg bg-[var(--bg-primary)] p-md">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Tags</span>
                    {!active || active.tags.length === 0 ? (
                        <span className="text-xs text-[var(--text-muted)]">
                            {active ? 'No tags.' : 'No conversation selected.'}
                        </span>
                    ) : (
                        <div className="flex flex-wrap gap-xs">
                            {active.tags.map(tag => (
                                <Badge key={tag} tone="neutral" size="sm">{tag}</Badge>
                            ))}
                        </div>
                    )}
                </div>
            </Card>
        </div>
    );
}
