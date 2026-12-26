import { useEffect, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Skeleton, toast } from '@cluaiz/ui/feedback';
import { Field } from '@cluaiz/ui/form';
import { Pencil, Plus, Trash2 } from '@cluaiz/ui/icon/lucide';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Dialog, LabelModal } from '@cluaiz/ui/overlay';
import type { WidgetSource } from '../../data/source.ts';
import { stagesOf } from '../../data/leadStages.ts';
import type { SavedReply } from '../../studio/types';
import { problemText } from '../../shared/problemText.ts';
import { LabelDot, useLabels } from '../inbox/LabelParts';
import { labelName, sameLabel, spellings } from '../inbox/labels.ts';
import { useForms } from '../leads/useLeads.ts';
import { Group, Row } from './SettingParts';
import { ONLY_READ } from './settingsHost.ts';

/** The Inbox changes the same saved replies and labels */
export function RepliesTab({ source, replies, readOnly, onSaveReplies }: { source: WidgetSource; replies: readonly SavedReply[]; readOnly: boolean; onSaveReplies(next: SavedReply[]): void }) {
    return <>
        <Replies replies={replies} readOnly={readOnly} onSave={onSaveReplies} />
        <Labels source={source} readOnly={readOnly} />
        <Steps source={source} />
    </>;
}

type ReplyDraft = Pick<SavedReply, 'id' | 'title' | 'body'>;
function Replies({ replies, readOnly, onSave }: { replies: readonly SavedReply[]; readOnly: boolean; onSave(next: SavedReply[]): void }) {
    const [draft, setDraft] = useState<ReplyDraft | null>(null), [gone, setGone] = useState<SavedReply | null>(null), title = draft?.title.trim() ?? '', body = draft?.body.trim() ?? '';
    const keep = () => {
        if (!draft || !title || !body) return;
        const next: SavedReply = { id: draft.id || crypto.randomUUID(), title, body, updatedAt: new Date().toISOString() };
        onSave(draft.id ? replies.map(one => (one.id === next.id ? next : one)) : [...replies, next]);
        setDraft(null);
        toast.success('Saved');
    };
    return <>
        <Group title="Saved replies" says="Type / in the message box to use one." off={readOnly ? ONLY_READ : undefined} action={<Button size="sm" variant="outline" disabled={readOnly} onClick={() => setDraft({ id: '', title: '', body: '' })}><Plus size={14} aria-hidden="true" />New reply</Button>}>
            {replies.length === 0 && <Row title={<span className="text-sm text-[var(--text-secondary)]">None yet. Save an answer that you write often.</span>} />}
            {replies.map(reply => <Row key={reply.id} title={<span dir="auto" className="line-clamp-1">{reply.title}</span>} says={<span dir="auto" className="line-clamp-1">{reply.body}</span>}>
                <IconButton size="sm" aria-label={`Edit ${reply.title}`} title="Edit" disabled={readOnly} onClick={() => setDraft(reply)}><Pencil aria-hidden="true" /></IconButton>
                <IconButton size="sm" aria-label={`Delete ${reply.title}`} title="Delete" disabled={readOnly} onClick={() => setGone(reply)}><Trash2 aria-hidden="true" /></IconButton></Row>)}
        </Group>
        <Dialog open={draft !== null} onClose={() => setDraft(null)} size="sm" title={draft?.id ? 'Edit reply' : 'New reply'} onSubmit={event => { event.preventDefault(); keep(); }}
            actions={[{ label: 'Cancel', onClick: () => setDraft(null) }, { label: 'Save', type: 'submit', disabled: !title || !body }]}>
            {draft && <div className="space-y-md"><Field label="Name"><Input dir="auto" maxLength={80} placeholder="Opening hours" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} /></Field>
                <Field label="Text"><TextArea dir="auto" rows={4} placeholder="The text for the message box" value={draft.body} onChange={event => setDraft({ ...draft, body: event.target.value })} /></Field></div>}</Dialog>
        <Dialog open={gone !== null} onClose={() => setGone(null)} size="sm" tone="danger" title={`Delete the reply ${gone?.title ?? ''}?`} description="It is taken out of the list. Messages that were sent with it stay."
            actions={[{ label: 'Cancel', onClick: () => setGone(null) }, { label: 'Delete', variant: 'destructive', onClick: () => { if (gone) onSave(replies.filter(one => one.id !== gone.id)); setGone(null); toast.success('Deleted'); } }]} />
    </>;
}

/** On how many chats each label is. Null while it is read */
function useTagCounts(source: WidgetSource, round: number): { counts: Record<string, number> | null; error?: unknown } {
    const [found, setFound] = useState<{ counts: Record<string, number> | null; error?: unknown }>({ counts: null });
    useEffect(() => {
        const stop = new AbortController();
        source.chatCounts({ view: 'all', filters: [], search: '' }, ['tag'], stop.signal).then(({ tag = {} }) => { if (!stop.signal.aborted) setFound({ counts: tag }); }, error => { if (!stop.signal.aborted) setFound({ counts: null, error }); });
        return () => stop.abort();
    }, [source, round]);
    return found;
}

function Labels({ source, readOnly }: { source: WidgetSource; readOnly: boolean }) {
    const [round, setRound] = useState(0), { counts, error } = useTagCounts(source, round), labels = useLabels(counts ?? {}, []), [adding, setAdding] = useState(false), [gone, setGone] = useState<string | null>(null), [busy, setBusy] = useState(false);
    /** The server has no list of labels: it knows one from the chats that have it, and "all" leaves out archived and blocked ones */
    const remove = async (label: string) => {
        const tags = spellings(label, labels.known), filters = [{ field: 'tags', op: 'in' as const, values: tags }];
        setBusy(true);
        try {
            let left = 0;
            for (const view of ['all', 'archived', 'blocked'] as const) left += (await source.updateChats({ matching: { view, filters, search: '' }, except: [] }, { remove_tags: tags })).failed.length;
            if (left) toast.warning(`${left.toLocaleString()} chats still have the label ${labelName(label)}. Try again.`); else { labels.forget(label); toast.success(`${labelName(label)} is deleted`); }
        } catch (error) { toast.error(problemText(error), { title: 'The label was not deleted' }); }
        setBusy(false);
        setRound(at => at + 1);
    };
    const count = gone ? labels.count(gone) : 0;
    return <>
        <Group title="Labels" says="For chats. The whole team sees a label as soon as a chat has it." off={readOnly ? ONLY_READ : undefined} action={<Button size="sm" variant="outline" disabled={readOnly || !counts} onClick={() => setAdding(true)}><Plus size={14} aria-hidden="true" />New label</Button>}>
            {error !== undefined && <Row wide title="The labels could not be read" says={<span role="alert">{problemText(error)}</span>}><Button size="sm" variant="outline" onClick={() => setRound(at => at + 1)}>Try again</Button></Row>}
            {!counts && error === undefined && <Row title={<span className="block" role="status" aria-label="Reading the labels"><Skeleton className="h-4 w-40" /></span>} />}
            {counts && labels.pool.length === 0 && <Row title={<span className="text-sm text-[var(--text-secondary)]">None yet. Make one, or put a label on a chat in the Inbox.</span>} />}
            {counts && labels.pool.map(label => { const chats = labels.count(label), name = labelName(label); return <Row key={label} title={<span className="flex min-w-0 items-center gap-sm"><LabelDot tag={label} /><span dir="auto" className="truncate">{name}</span></span>}
                says={chats ? `${chats.toLocaleString()} ${chats === 1 ? 'chat' : 'chats'}` : 'On no chat yet. Only you see it, on this computer.'}>
                <IconButton size="sm" aria-label={`Delete ${name}`} title="Delete" disabled={readOnly || busy} onClick={() => setGone(label)}><Trash2 aria-hidden="true" /></IconButton></Row>; })}
        </Group>
        <LabelModal isOpen={adding} onClose={() => setAdding(false)} existingTags={labels.pool} onApply={() => setAdding(false)}
            onCreate={(name, colour) => {
                const label = `${name.replace(/:/g, ' ').trim()}:${colour}`;
                if (labels.pool.some(one => sameLabel(one, label))) toast.info(`There is a label ${labelName(label)} already.`); else { labels.make(label); toast.success('Saved'); }
                setAdding(false);
            }} />
        <Dialog open={gone !== null} onClose={() => setGone(null)} size="sm" tone="danger" title={`Delete the label ${gone ? labelName(gone) : ''}?`} description={count ? `It is taken off ${count > 1 ? `${count.toLocaleString()} chats` : 'one chat'} and off archived and blocked ones, for the whole team. The chats stay.` : 'It is on no chat of the Inbox. It is also taken off archived and blocked ones.'}
            actions={[{ label: 'Cancel', onClick: () => setGone(null) }, { label: 'Delete label', variant: 'destructive', onClick: () => { if (gone) void remove(gone); setGone(null); } }]} />
    </>;
}

/** To read only: the server has the same steps for every form and no way to change them */
function Steps({ source }: { source: WidgetSource }) {
    const { forms, failed, again } = useForms(source), own = (forms ?? []).filter(form => !form.removed && form.stages?.length), names = (form?: Parameters<typeof stagesOf>[0]) => stagesOf(form).map(stage => stage.label).join('  ›  ');
    return <Group title="Steps of a lead" says="Where a lead stands, in the table and on the board of Leads.">
        {own.map(form => <Row key={form.id} title={form.name} says={names(form)} />)}
        {forms === null ? <Row title={<span className="block" role="status" aria-label="Reading the forms"><Skeleton className="h-4 w-40" /></span>} />
            : failed ? <Row wide title="The forms could not be read" says="Each form can have its own steps."><Button size="sm" variant="outline" onClick={again}>Try again</Button></Row>
            : <Row title={own.length ? 'All others' : 'Every form'} says={names()} />}
    </Group>;
}
