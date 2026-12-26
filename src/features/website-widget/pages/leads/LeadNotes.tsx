import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { TextArea } from '@cluaiz/ui/input';
import type { LeadNote } from '../../data/leadRecords.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { Part } from './LeadDetail';
import { ownerText, whenText } from './leadsText.ts';

/** Notes of the team about a lead. The visitor never sees them. */
export function LeadNotes({ source, leadId, me, now, readOnly, round }: { source: WidgetSource; leadId: string; me: string | null; now: number; readOnly: boolean; round: number }) {
    const [notes, setNotes] = useState<LeadNote[]>([]), [text, setText] = useState(''), [sending, setSending] = useState(false);
    const [failed, setFailed] = useState<unknown>(null), [again, setAgain] = useState(0);
    useEffect(() => {
        const stop = new AbortController();
        setFailed(null);
        source.lead(leadId, stop.signal).then(found => { if (!stop.signal.aborted) setNotes(found.notes); }, error => { if (!stop.signal.aborted) setFailed(error); });
        return () => stop.abort();
    }, [source, leadId, round, again]);
    const add = async () => {
        if (!text.trim() || sending) return;
        setSending(true);
        try {
            const note = await source.addLeadNote(leadId, text.trim());
            setNotes(now => [note, ...now.filter(one => one.id !== note.id)]);
            setText('');
        } catch (error) { toast.error(problemText(error)); }
        finally { setSending(false); }
    };
    if (failed instanceof NotSupported) return <Part><p className="m-0 text-sm text-[var(--text-secondary)]">This server does not keep notes about a lead yet.</p></Part>;
    if (readOnly && !notes.length && !failed) return <Part><p className="m-0 text-sm text-[var(--text-secondary)]">No note yet.</p></Part>;
    return <Part><div className="space-y-md">
        {!readOnly && <div className="space-y-sm">
            <TextArea aria-label="New note" placeholder="Write a note for your team" rows={3} value={text} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void add(); }} />
            {text.trim() && <Button size="sm" disabled={sending} onClick={() => void add()}>Save note</Button>}</div>}
        {Boolean(failed) && <p role="alert" className="m-0 text-sm text-[var(--text-secondary)]">The notes could not be read. <Button size="sm" variant="outline" onClick={() => setAgain(again + 1)}>Try again</Button></p>}
        {notes.map(note => <div key={note.id} className="text-sm"><p dir="auto" className="m-0 whitespace-pre-wrap text-[var(--text-primary)] [overflow-wrap:anywhere]">{note.text}</p>
            <span className="text-xs text-[var(--text-secondary)]">{ownerText(note.author_user_id, me)}, {whenText(note.created_at, now)}</span></div>)}
    </div></Part>;
}
