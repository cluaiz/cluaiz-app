import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge, FactList, Tag, TimeLine } from '@cluaiz/ui/display';
import { Skeleton } from '@cluaiz/ui/feedback';
import { List, Plus } from '@cluaiz/ui/icon';
import { FileText, History, MessageSquare } from '@cluaiz/ui/icon/lucide';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { cellOf } from '../../data/leadColumns.ts';
import type { FormAttempt, Lead, LeadChange, LeadEvent, LeadForm } from '../../data/leadRecords.ts';
import { stageOf, stagesOf } from '../../data/leadStages.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { answerNode } from './leadCells';
import { FollowUpPicker } from './FollowUpPicker';
import { LeadChat } from './LeadChat';
import { LeadContact } from './LeadContact';
import { LeadNotes } from './LeadNotes';
import { WON_BY, eventText, formName, ownerText, stageTone, whenText } from './leadsText.ts';

export function Part({ title, children }: { /** Left out where a tab already says it */ title?: string; children: ReactNode }) {
    return <section className="border-b border-[var(--border-color)] p-md last:border-b-0">{title && <h3 className="m-0 mb-sm text-sm font-semibold text-[var(--text-primary)]">{title}</h3>}{children}</section>;
}

/** What happened with this lead, oldest first. An older server without it says so. */
function Happened({ source, lead, forms, me, now, round }: { source: WidgetSource; lead: Lead; forms: readonly LeadForm[]; me: string | null; now: number; round: number }) {
    const [events, setEvents] = useState<LeadEvent[] | null>(null), [next, setNext] = useState<string | null>(null), [failed, setFailed] = useState<unknown>(null), [again, setAgain] = useState(0);
    useEffect(() => {
        const stop = new AbortController();
        setFailed(null);
        source.leadEvents(lead.id, null, stop.signal).then(page => { if (!stop.signal.aborted) { setEvents(page.rows); setNext(page.nextCursor); } }, error => { if (!stop.signal.aborted) setFailed(error); });
        return () => stop.abort();
    }, [source, lead.id, round, again]);
    const older = () => { if (next) source.leadEvents(lead.id, next).then(page => { setEvents(now => [...(now ?? []), ...page.rows]); setNext(page.nextCursor); }, setFailed); };
    const known = [...(events ?? [])].sort((a, b) => a.at - b.at);
    return <Part>
        {!events && !failed && <div role="status" aria-label="Loading" className="space-y-sm">{['w-3/5', 'w-4/5'].map(width => <Skeleton key={width} className={`h-3.5 ${width}`} />)}</div>}
        {next && <Button size="sm" variant="ghost" className="mb-sm" onClick={older}>Show earlier steps</Button>}
        {known.length > 0 && <TimeLine items={known.map(event => ({ id: event.id, at: event.at, time: whenText(event.at, now), ...eventText(event, forms, me) }))} />}
        {events && known.length === 0 && <p className="m-0 text-sm text-[var(--text-secondary)]">Nothing is written down for this lead yet.</p>}
        {Boolean(failed) && <p className="m-0 text-sm text-[var(--text-secondary)]">{failed instanceof NotSupported ? 'This server does not keep the steps of a lead yet.' : <>The steps could not be read. <Button size="sm" variant="ghost" onClick={() => setAgain(again + 1)}>Try again</Button></>}</p>}
    </Part>;
}

type Side = 'details' | 'chat' | 'notes' | 'history';

/** Everything about one lead: how to reach the person stays on top; below it the next step and the answers, the chat, the notes, or what happened. It fills the height it is given. Give it the lead's id as `key`. */
export function LeadDetail({ source, lead, forms, me, now, readOnly, busy, round, knownTags, onChange, onOpenChat }: {
    source: WidgetSource; lead: Lead; forms: readonly LeadForm[]; me: string | null; now: number; readOnly: boolean; busy: boolean; round: number; knownTags: readonly string[];
    onChange: (change: LeadChange) => void; onOpenChat?: (sessionId: string) => void;
}) {
    const form = forms.find(one => one.id === lead.form_id) ?? null, stage = stageOf(lead.stage, form), stages = stagesOf(form), locked = readOnly || busy;
    const [reason, setReason] = useState(lead.stage_reason ?? '');
    useEffect(() => setReason(lead.stage_reason ?? ''), [lead.stage_reason]);
    const keepReason = () => { if (reason.trim() !== (lead.stage_reason ?? '')) onChange({ stage_reason: reason.trim() || null }); };
    const owners = [{ value: '', label: 'Nobody' }, ...(me ? [{ value: me, label: 'You' }] : []), ...(lead.owner_user_id && lead.owner_user_id !== me ? [{ value: lead.owner_user_id, label: ownerText(lead.owner_user_id, me) }] : [])];
    /** The answers with the words they were asked with, also questions that are gone from the form */
    const answers = lead.answers.map(answer => {
        const label = answer.label || answer.field_id, cell = cellOf(lead, { field_id: answer.field_id, label });
        return { id: answer.field_id, label, value: cell && answerNode(lead, { field_id: answer.field_id, label }) };
    });
    const [side, setSide] = useState<Side>('details');

    return <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 space-y-sm border-b border-[var(--border-color)] p-md">
            <div className="flex flex-wrap items-center gap-x-sm gap-y-xs text-sm text-[var(--text-secondary)]"><Badge size="sm" tone={stageTone(stage, form)} dot>{stage.label}</Badge><span>{lead.form_id ? formName(forms, lead.form_id, true) : 'From the chat'}, came in {whenText(lead.created_at, now).replace(/^(Today|Yesterday)/, word => word.toLowerCase())}</span></div>
            <LeadContact lead={lead} />
        </div>
        <div className="shrink-0 border-b border-[var(--border-color)] px-md py-sm"><Tabs<Side> variant="segment" size="sm" fullWidth overflow={false} aria-label="About this lead" value={side} onChange={setSide} items={[{ id: 'details', label: 'Details', icon: <List size={14} /> },
            { id: 'chat', label: 'Chat', icon: <MessageSquare size={14} />, disabled: !lead.session_id, title: lead.session_id ? undefined : 'This lead has no chat' },
            { id: 'notes', label: 'Notes', icon: <FileText size={14} /> }, { id: 'history', label: 'History', icon: <History size={14} /> }]} /></div>
        {side === 'chat' && lead.session_id ? <div className="flex min-h-0 flex-1 flex-col"><LeadChat key={lead.session_id} source={source} sessionId={lead.session_id} now={now} round={round} onOpenChat={onOpenChat} /></div>
        : <div className="min-h-0 flex-1 overflow-y-auto">{side === 'notes' ? <LeadNotes source={source} leadId={lead.id} me={me} now={now} readOnly={readOnly} round={round} />
        : side === 'history' ? <Happened source={source} lead={lead} forms={forms} me={me} now={now} round={round} /> : <>
        <Part title="Next step"><div className="space-y-sm">
            <div className="flex flex-wrap gap-sm">
                <Dropdown label="Stage" trigger="field" size="sm" select="single" value={stage.id} disabled={locked} onChange={id => { if (id !== stage.id) onChange({ stage: id }); }}
                    options={[...(stages.some(one => one.id === stage.id) ? [] : [{ value: stage.id, label: stage.label }]), ...stages.map(one => ({ value: one.id, label: one.label }))]} />
                <Dropdown label="Owner" trigger="field" size="sm" select="single" value={lead.owner_user_id ?? ''} disabled={locked} onChange={id => { if (id !== (lead.owner_user_id ?? '')) onChange({ owner_user_id: id || null }); }} options={owners} />
                <FollowUpPicker day={lead.next_follow_up} now={now} disabled={locked} onChange={day => onChange({ next_follow_up: day })} />
            </div>
            {stage.outcome === 'lost' && <Input sizeVariant="sm" label="Reason" value={reason} disabled={locked} placeholder="Why was it lost?" onChange={event => setReason(event.target.value)} onBlur={keepReason} onKeyDown={event => { if (event.key === 'Enter') keepReason(); }} />}
            {stage.outcome === 'won' && lead.won_by && <FactList items={[{ label: 'Won by', value: WON_BY[lead.won_by] }]} />}
        </div></Part>
        {answers.length > 0 && <Part title={form?.name ?? 'Answers'}><FactList items={answers} emptyText="No answer" /></Part>}
        {(lead.tags.length > 0 || !readOnly) && <Part title="Tags"><div className="flex flex-wrap items-center gap-xs">
            {lead.tags.map(tag => <Tag key={tag} size="sm" onRemove={locked ? undefined : () => onChange({ remove_tags: [tag] })}>{tag}</Tag>)}
            {!readOnly && <Dropdown trigger="chip" size="sm" label="Add" icon={Plus} aria-label="Add a tag" value="" disabled={busy} onChange={tag => { if (tag.trim()) onChange({ add_tags: [tag.trim()] }); }}
                options={knownTags.filter(tag => !lead.tags.includes(tag)).map(tag => ({ value: tag, label: tag }))} allowCustomInput customInputPlaceholder="New tag" />}
        </div></Part>}</>}</div>}
    </div>;
}

/** A form that was not sent: only how far the visitor came */
export function AttemptDetail({ attempt, forms, now, onOpenChat }: { attempt: FormAttempt; forms: readonly LeadForm[]; now: number; onOpenChat?: (sessionId: string) => void }) {
    const form = forms.find(one => one.id === attempt.form_id)?.name ?? 'Removed form';
    return <div className="h-full overflow-y-auto">
        {attempt.session_id && onOpenChat && <div className="border-b border-[var(--border-color)] p-md"><Button size="sm" onClick={() => onOpenChat(attempt.session_id!)}><MessageSquare size={14} aria-hidden="true" />Open chat</Button></div>}
        <Part title={`“${form}” was not sent`}><p className="m-0 text-sm text-[var(--text-secondary)]">{attempt.last_field_label ? `The visitor stopped at “${attempt.last_field_label}”.` : 'The visitor opened the form and did not start.'} What was typed is not kept, because the form was not sent.</p></Part>
        <Part title="What happened"><TimeLine items={[{ id: 'opened', text: 'Opened the form', at: attempt.opened_at, time: whenText(attempt.opened_at, now) },
            ...(attempt.state === 'started' ? [{ id: 'left', text: `Stopped at “${attempt.last_field_label ?? 'a field'}”`, at: attempt.updated_at, time: whenText(attempt.updated_at, now) }] : [])]} /></Part>
    </div>;
}
