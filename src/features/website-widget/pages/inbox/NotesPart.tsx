import { useEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Skeleton, toast } from '@cluaiz/ui/feedback';
import { TextArea } from '@cluaiz/ui/input';
import type { WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { draftPlace, type Drafts } from './drafts.ts';
import { clock, dayName } from './inboxText.ts';
import { useNotes } from './useNotes.ts';

/** What the team writes down about a chat. It is far from the reply box and has its own method of the server, so nothing written here can reach the visitor. */
export function Notes({ source, chatId, me, now, news, readOnly, drafts, focus }: {
    source: WidgetSource; chatId: string; me: string; now: number; news: number; readOnly: boolean; drafts: Drafts;
    /** Goes up when the user asked to write a note */
    focus: number;
}) {
    const notes = useNotes(source, chatId, news), place = draftPlace(chatId, 'note'), [text, setText] = useState(drafts.get(place) ?? ''), [saving, setSaving] = useState(false), box = useRef<HTMLTextAreaElement>(null);
    const type = (next: string) => { setText(next); if (next) drafts.set(place, next); else drafts.delete(place); };
    useEffect(() => { if (focus) box.current?.focus(); }, [focus]);
    const add = async () => {
        if (!text.trim() || saving) return;
        setSaving(true);
        try { await notes.add(text.trim()); type(''); } catch (error) { toast.error(`The note was not saved. ${problemText(error)}`); }
        setSaving(false);
    };
    return <div className="space-y-md">
        {!readOnly && <div className="space-y-sm">
            <TextArea ref={box} aria-label="New note" placeholder="Write something for your team" autoResize minRows={2} maxRows={8} maxLength={4000} value={text} onChange={event => type(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void add(); } }} />
            <div className="flex items-center justify-between gap-sm"><span className="text-xs text-[var(--text-secondary)]">Visitors never see notes.</span>
                <Button size="sm" variant="outline" disabled={!text.trim() || saving} onClick={() => void add()}>Add note</Button></div></div>}
        {notes.phase === 'loading' && <div role="status" aria-label="Loading notes" className="space-y-sm"><Skeleton className="h-3.5 w-4/5" /><Skeleton className="h-3.5 w-2/5" /></div>}
        {(notes.phase === 'error' || notes.phase === 'unsupported') && <div className="text-sm text-[var(--text-secondary)]"><p className="m-0">{notes.phase === 'error' ? 'The notes could not be read.' : 'This server cannot show notes yet.'}</p>
            {notes.phase === 'error' && <Button className="mt-sm" size="sm" variant="outline" onClick={notes.again}>Try again</Button>}</div>}
        {notes.notes.length > 0 && <ul aria-label="Notes" className="m-0 list-none space-y-md p-0">{notes.notes.map(note => <li key={note.id} className="text-sm">
            <p dir="auto" className="m-0 whitespace-pre-wrap text-[var(--text-primary)] [overflow-wrap:anywhere]">{note.text}</p>
            <p className="m-0 mt-0.5 text-xs text-[var(--text-secondary)]">{note.sender_user_id === me ? 'You' : note.sender_name || 'Team'}, {dayName(note.created_at, now)} {clock(note.created_at)}</p></li>)}</ul>}
        {notes.phase === 'ready' && !notes.notes.length && !notes.reading && !notes.more && <p className="m-0 text-sm text-[var(--text-secondary)]">No notes yet.</p>}
        {notes.phase === 'ready' && (notes.reading ? <p role="status" className="m-0 text-xs text-[var(--text-secondary)]">Looking through older messages…</p>
            : notes.more && <Button size="sm" variant="ghost" onClick={notes.readOlder}>Look for older notes</Button>)}
    </div>;
}
