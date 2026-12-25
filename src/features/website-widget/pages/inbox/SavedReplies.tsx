import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Pencil, Trash2 } from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Drawer } from '@cluaiz/ui/overlay';
import type { SavedReply } from '../../studio/types';

const EMPTY = { id: '', title: '', body: '' };

/** The saved replies of the widget: they are in widget.json and come up with / in the message box */
export function SavedReplies({ open, replies, onSave, onClose }: { open: boolean; replies: readonly SavedReply[]; onSave(next: SavedReply[]): void; onClose(): void }) {
    const [draft, setDraft] = useState(EMPTY), title = draft.title.trim(), body = draft.body.trim();
    const save = () => {
        const reply = { id: draft.id || crypto.randomUUID(), title, body, updatedAt: new Date().toISOString() };
        onSave(draft.id ? replies.map(one => (one.id === draft.id ? reply : one)) : [...replies, reply]);
        setDraft(EMPTY);
    };
    return <Drawer open={open} onClose={onClose} title="Saved replies"><div className="space-y-lg p-md">
        <form className="space-y-sm" onSubmit={event => { event.preventDefault(); if (title && body) save(); }}>
            <Input aria-label="Name" placeholder="Name, such as Opening hours" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} />
            <TextArea aria-label="Text" placeholder="The text that is put in the message box" rows={4} value={draft.body} onChange={event => setDraft({ ...draft, body: event.target.value })} />
            <div className="flex justify-end gap-sm">{draft.id && <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(EMPTY)}>Cancel</Button>}<Button type="submit" size="sm" disabled={!title || !body}>{draft.id ? 'Save' : 'Add'}</Button></div>
        </form>
        <ul className="m-0 list-none space-y-xs p-0">{replies.map(reply => <li key={reply.id} className="flex items-start gap-sm rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-sm">
            <div className="min-w-0 flex-1"><div dir="auto" className="truncate text-sm font-semibold text-[var(--text-primary)]">{reply.title}</div><div dir="auto" className="line-clamp-2 text-sm text-[var(--text-secondary)]">{reply.body}</div></div>
            <IconButton size="sm" aria-label={`Edit ${reply.title}`} onClick={() => setDraft({ id: reply.id, title: reply.title, body: reply.body })}><Pencil /></IconButton>
            <IconButton size="sm" aria-label={`Delete ${reply.title}`} onClick={() => { onSave(replies.filter(one => one.id !== reply.id)); if (draft.id === reply.id) setDraft(EMPTY); }}><Trash2 /></IconButton>
        </li>)}</ul>
    </div></Drawer>;
}
