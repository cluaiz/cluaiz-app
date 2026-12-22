import { useEffect, useId, useState } from 'react';
import { Brain, Pin, RefreshCw } from '../icon/lucide';
import { Dialog } from '../overlay';
import { Button } from '../button';
import { Input, TextArea } from '../input';
import { Badge } from '../display';
import { useToastWhen } from '../feedback';
import { Dropdown } from '../select';

export type ChatMemoryScope = 'chat' | 'workspace' | 'global';
export type ChatMemoryStatus = 'proposed' | 'confirmed' | 'active' | 'superseded' | 'invalidated' | 'moved';

/** One stored fact or preference (the Engine's note). */
export interface ChatMemoryNote {
    id: string; text: string; scope: ChatMemoryScope; owner: string | null; status: ChatMemoryStatus; pinned: boolean; by: string;
    sources: string[]; valid_from: string; updated_at: string; invalid_at: string | null; supersedes: string | null;
    /** For a `moved` note: the project memory file it became */
    moved_to?: string;
}

/** What the AI Memory dialog shows and does; the App fills it from the Engine notes (useAiMemory). */
export interface ChatMemoryData {
    /** The Engine workspace the notes belong to; null until read. Writing needs it. */
    workspace: string | null;
    notes: ChatMemoryNote[];
    loading: boolean;
    pending: boolean;
    /** A write may have landed: Refresh before writing again. */
    needsRefresh: boolean;
    error: string | null;
    message: string | null;
    /** Changes when the connection changes; the dialog's filters reset. */
    connection?: string;
    refresh(): Promise<unknown> | void;
    create(note: { text: string; scope: ChatMemoryScope }): Promise<unknown> | unknown;
    confirm(note: ChatMemoryNote): Promise<unknown> | unknown;
    pin(note: ChatMemoryNote, pinned: boolean): Promise<unknown> | unknown;
    invalidate(note: ChatMemoryNote): Promise<unknown> | unknown;
    move(note: ChatMemoryNote): Promise<unknown> | unknown;
}

/** The Engine's limit for one note, in UTF-8 bytes. */
export const CHAT_MEMORY_NOTE_MAX_BYTES = 2000;
const NOTE_TEXT_MAX_BYTES = CHAT_MEMORY_NOTE_MAX_BYTES;
const noteTextBytes = (text: string) => new TextEncoder().encode(text.trim()).length;
const isCurrentNote = (note: Pick<ChatMemoryNote, 'status'>) => !['superseded', 'invalidated', 'moved'].includes(note.status);
type NoteScope = ChatMemoryScope;

export interface ChatMemoryDialogProps {
    open: boolean;
    onClose(): void;
    /** The open chat; "This chat" scope needs it. */
    chatId?: string | null;
    workspacePath?: string;
    /** Private chats read and save no memory. */
    privateChat?: boolean;
    memory: ChatMemoryData;
}

/** AI Memory: human controls over stored facts and preferences (add, confirm, pin, move, mark inactive). It neither changes prompts nor owns storage. */
export function ChatMemoryDialog({ open, onClose, chatId, workspacePath, privateChat, memory }: ChatMemoryDialogProps) {
    useToastWhen(memory.error);
    const [draft, setDraft] = useState(''), [scope, setScope] = useState<NoteScope>(chatId ? 'chat' : 'workspace');
    const [search, setSearch] = useState(''), [scopeFilter, setScopeFilter] = useState('all'), [statusFilter, setStatusFilter] = useState('current');
    const [inactiveId, setInactiveId] = useState<string | null>(null);
    const titleId = useId();
    useEffect(() => {
        setDraft(''); setScope(chatId ? 'chat' : 'workspace'); setSearch(''); setScopeFilter('all'); setStatusFilter('current'); setInactiveId(null);
    }, [open, chatId, workspacePath, privateChat, memory.connection]);
    const bytes = noteTextBytes(draft);
    const busy = memory.loading || memory.pending;
    const writable = !busy && !memory.needsRefresh && Boolean(memory.workspace) && !privateChat;
    const notes = memory.notes.filter(item => (scopeFilter === 'all' || item.scope === scopeFilter)
        && (statusFilter === 'all' || (statusFilter === 'current' ? isCurrentNote(item) : item.status === statusFilter))
        && `${item.text} ${item.id} ${item.by} ${item.sources.join(' ')}`.toLowerCase().includes(search.trim().toLowerCase()));
    return <Dialog open={open} onClose={onClose} size="lg" icon={<Brain />} title="AI Memory"
        headerExtra={<div className="flex items-center gap-xs">
                <Button type="button" variant="ghost" size="icon" aria-label="Refresh AI memory" title="Read current Engine notes" disabled={busy || privateChat} onClick={() => void memory.refresh()}><RefreshCw size={15} /></Button>
            </div>}>
        <div className="space-y-lg">
            {privateChat ? <p className="text-sm text-[var(--text-secondary)]"><strong className="font-semibold text-[var(--text-primary)]">Private chat.</strong> Durable AI Memory is unavailable in private chats. No notes were read or saved.</p> : <>
                <p className="text-sm text-[var(--text-secondary)]">Facts and preferences stored by the Engine. Confirmation and pinning are separate; pinning alone does not approve a proposed note.</p>
                {memory.workspace && <p className="break-all text-sm text-[var(--text-muted)]">Engine workspace: {memory.workspace}</p>}
                                        {memory.message && <p role="status" className="text-sm text-[var(--accent-color)]">{memory.message}</p>}
                <form className="space-y-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md" onSubmit={async event => {
                    event.preventDefault();
                    if (writable && bytes > 0 && bytes <= NOTE_TEXT_MAX_BYTES && await memory.create({ text: draft, scope })) setDraft('');
                }}>
                    <TextArea id={titleId + '-text'} label="Add a fact or preference" value={draft} onChange={event => setDraft(event.target.value)} disabled={!writable}
                        rows={3} placeholder="What should be remembered?" />
                    <div className="flex flex-wrap items-center justify-between gap-sm">
                        <div role="group" aria-label="New memory scope"><Dropdown value={scope} onChange={value => setScope(value as NoteScope)} disabled={!writable}
                            options={[...(chatId ? [{ value: 'chat', label: 'This chat' }] : []), { value: 'workspace', label: 'This workspace' }, { value: 'global', label: 'All chats (global)' }]} /></div>
                        <Button type="submit" size="sm" disabled={!writable || bytes === 0 || bytes > NOTE_TEXT_MAX_BYTES}>{memory.pending ? 'Saving…' : 'Save note'}</Button>
                    </div>
                    <p className={'text-xs ' + (bytes > NOTE_TEXT_MAX_BYTES ? 'text-[var(--status-error)]' : 'text-[var(--text-muted)]')}>{bytes} / {NOTE_TEXT_MAX_BYTES} UTF-8 bytes. Your note is confirmed on save.</p>
                    {scope === 'global' && <p className="text-sm text-[var(--text-secondary)]">This fact can apply across chats and workspaces on this Engine.</p>}
                </form>
                <div className="space-y-sm">
                    <Input aria-label="Filter memory notes" value={search} onChange={event => setSearch(event.target.value)} placeholder="Find a note…" sizeVariant="sm" />
                    <div className="flex flex-wrap gap-sm">
                        <div role="group" aria-label="Filter memory scope"><Dropdown value={scopeFilter} onChange={setScopeFilter} options={[
                            { value: 'all', label: 'All applicable scopes' }, { value: 'chat', label: 'This chat' }, { value: 'workspace', label: 'Workspace' }, { value: 'global', label: 'Global' }]} /></div>
                        <div role="group" aria-label="Filter memory status"><Dropdown value={statusFilter} onChange={setStatusFilter} options={[
                            { value: 'current', label: 'Current records' }, { value: 'all', label: 'All records' }, { value: 'proposed', label: 'Proposed' },
                            { value: 'confirmed', label: 'Confirmed' }, { value: 'active', label: 'Active' }, { value: 'invalidated', label: 'Inactive' }, { value: 'superseded', label: 'Superseded' }, { value: 'moved', label: 'Moved to project' }]} /></div>
                    </div>
                </div>
                {memory.loading ? <p role="status">Reading Engine notes…</p> : !memory.error && notes.length === 0 ? <p role="status" className="text-[var(--text-secondary)]">{memory.notes.length ? 'No notes match these filters.' : 'No applicable notes yet.'}</p> : null}
                <ul className="space-y-md" aria-label="AI memory notes">
                    {notes.map(item => {
                        const current = isCurrentNote(item);
                        return <li key={item.id} className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md" data-note-id={item.id}>
                            <div className="mb-sm flex flex-wrap items-center gap-1.5"><Badge variant="outline">{item.status === 'invalidated' ? 'Inactive' : item.status}</Badge><Badge>{item.scope}</Badge>{item.pinned && <Badge variant="outline"><Pin size={11} /> Pinned</Badge>}</div>
                            <p className="whitespace-pre-wrap break-words">{item.text}</p>
                            <p className="mt-sm text-xs text-[var(--text-muted)]">By {item.by} · {new Date(item.updated_at).toLocaleString()}</p>
                            <details className="mt-sm text-sm text-[var(--text-secondary)]"><summary className="cursor-pointer">Source and record details</summary>
                                <p className="break-all">ID: {item.id} · Owner: {item.owner || 'All applicable scopes'}</p>
                                <p>Valid from: {item.valid_from}</p>{item.invalid_at && <p>Inactive since: {item.invalid_at}</p>}
                                {item.supersedes && <p>Supersedes: {item.supersedes}</p>}
                                {item.moved_to && <p className="break-all">Moved to: {item.moved_to}</p>}
                                <p className="break-all">Sources: {item.sources.length ? item.sources.join(', ') : 'No source reference supplied'}</p>
                            </details>
                            {current && <div className="mt-md flex flex-wrap gap-sm">
                                {item.status === 'proposed' && <Button type="button" size="sm" variant="outline" disabled={!writable} onClick={() => void memory.confirm(item)}>Confirm note</Button>}
                                <Button type="button" size="sm" variant="ghost" disabled={!writable} onClick={() => void memory.pin(item, !item.pinned)}>{item.pinned ? 'Unpin' : 'Pin'}</Button>
                                {item.status === 'confirmed' && item.scope === 'workspace' && <Button type="button" size="sm" variant="ghost" disabled={!writable}
                                    title="Save it as a fact in the project's .agents/memory folder" onClick={() => void memory.move(item)}>Move to project memory</Button>}
                                <Button type="button" size="sm" variant="ghost" disabled={!writable} onClick={() => setInactiveId(item.id)}>Mark inactive</Button>
                            </div>}
                            {inactiveId === item.id && current && <div className="mt-sm space-y-sm rounded-sm border border-[var(--border-color)] p-sm">
                                <p className="text-sm">Stop using this note? Its record will remain in history.</p>
                                <Button type="button" size="sm" variant="destructive" disabled={!writable} onClick={async () => { if (await memory.invalidate(item)) setInactiveId(null); }}>Confirm inactive</Button>
                                <Button type="button" size="sm" variant="ghost" onClick={() => setInactiveId(null)}>Keep note</Button>
                            </div>}
                        </li>;
                    })}
                </ul>
                {memory.pending && <p role="status" className="text-sm text-[var(--text-muted)]">Waiting for the Engine. Closing does not undo an in-flight save; reopen and Refresh to check.</p>}
            </>}
        </div>
    </Dialog>;
}
