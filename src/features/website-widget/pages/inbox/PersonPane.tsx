import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ChatPersonLabel } from '@cluaiz/ui/chat';
import { FactList, TimeLine } from '@cluaiz/ui/display';
import { Skeleton } from '@cluaiz/ui/feedback';
import { Plus } from '@cluaiz/ui/icon';
import type { ChatChange, ChatRow, Person } from '../../data/chatRecords.ts';
import { stageOf } from '../../data/leadStages.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import type { Drafts } from './drafts.ts';
import { LabelTag } from './LabelParts';
import { Notes } from './NotesPart';
import { ago, isOnline, languageName, nameOf, pageName } from './inboxText.ts';

type Fact = { label: string; value: ReactNode };
/** Only what is stored; the server leaves the rest out */
const facts = (rows: [string, ReactNode][]): Fact[] => rows.filter(([, value]) => value !== undefined && value !== null && value !== '').map(([label, value]) => ({ label, value }));

function Part({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
    return <section className="border-t border-[var(--border-color)] p-md"><div className="mb-sm flex min-h-6 items-center justify-between gap-sm"><h3 className="m-0 text-sm font-semibold text-[var(--text-primary)]">{title}</h3>{action}</div>{children}</section>;
}

/** Who the visitor of the open chat is, and what the team wrote down about the chat. Give it the chat's id as `key`. */
export function PersonPane({ source, row, me, now, news, drafts, noteFocus, readOnly, onChange, onLabel, onOpenLead }: {
    source: WidgetSource; row: ChatRow; me: string; now: number; news: number; drafts: Drafts; noteFocus: number; readOnly: boolean; onChange(change: ChatChange): void; onLabel(): void; onOpenLead(leadId: string): void;
}) {
    const [person, setPerson] = useState<Person | null>(null), [failed, setFailed] = useState<Error | null>(null), [round, setRound] = useState(0);
    useEffect(() => {
        const stop = new AbortController();
        setFailed(null);
        source.person(row.session_id, stop.signal).then(found => { if (!stop.signal.aborted) setPerson(found); }, error => { if (!stop.signal.aborted) setFailed(error instanceof Error ? error : new Error(String(error))); });
        return () => stop.abort();
    }, [source, row.session_id, round]);

    const { text: title, known } = nameOf(row), when = (at?: number) => (at ? ago(at, now) : undefined);
    const contact = facts([['Phone', person?.phone ?? row.visitor_phone], ['Email', person?.email ?? row.visitor_email], ['Company', person?.company]]);
    const place = [person?.city, person?.country].filter(Boolean).join(', ');
    const visit = facts([['Place', place && person?.approximate ? `${place} (approximate)` : place], ['Device', [person?.device, person?.os, person?.browser].filter(Boolean).join(', ')], ['Language', person?.language && languageName(person.language)], ['Time zone', person?.time_zone],
        ['First visit', when(person?.first_seen_at)], ['Last seen', when(person?.last_seen_at)], ['Visits', person?.visit_count?.toLocaleString()], ['Came from', person?.referrer]]);
    const leadId = person?.lead_id ?? row.lead_id, stage = person?.lead_stage ?? row.lead_stage, tags = row.tags;

    return <div className="pb-lg">
        <div className="px-md py-lg"><ChatPersonLabel size="lg" title={title} named={known && Boolean(row.visitor_name?.trim())} online={isOnline(row, now)} note={known ? undefined : 'Has not given a name yet'} /></div>
        {contact.length > 0 && <Part title="Contact"><FactList items={contact} /></Part>}
        {(tags.length > 0 || !readOnly) && <Part title="Labels" action={!readOnly && <Button size="sm" variant="ghost" onClick={onLabel}><Plus size={14} aria-hidden="true" />Label</Button>}>
            {tags.length ? <div className="flex flex-wrap items-center gap-xs">{tags.map(tag => <LabelTag key={tag} tag={tag} onRemove={readOnly ? undefined : () => onChange({ remove_tags: [tag] })} />)}</div>
                : <p className="m-0 text-sm text-[var(--text-secondary)]">No label yet.</p>}
        </Part>}
        <Part title="Notes"><Notes source={source} chatId={row.session_id} me={me} now={now} news={news} readOnly={readOnly} drafts={drafts} focus={noteFocus} /></Part>
        {leadId && <Part title="Lead" action={<Button size="sm" variant="ghost" onClick={() => onOpenLead(leadId)}>Open lead</Button>}>
            {stage ? <FactList items={facts([['Stage', stageOf(stage).label]])} /> : <p className="m-0 text-sm text-[var(--text-secondary)]">This visitor left a contact.</p>}</Part>}
        {!person && !failed && <div role="status" aria-label="Loading details" className="space-y-sm border-t border-[var(--border-color)] p-md">{['w-1/3', 'w-4/5', 'w-3/5', 'w-2/3'].map(width => <Skeleton key={width} className={`h-3.5 ${width}`} />)}</div>}
        {failed && <Part title="Visit"><p className="m-0 text-sm text-[var(--text-secondary)]">{failed instanceof NotSupported ? 'This server does not give more about a visitor yet.' : 'More about this visitor could not be read.'}</p>
            {!(failed instanceof NotSupported) && <Button className="mt-sm" size="sm" variant="outline" onClick={() => setRound(round + 1)}>Try again</Button>}</Part>}
        {visit.length > 0 && <Part title="Visit"><FactList items={visit} /></Part>}
        {Boolean(person?.pages?.length) && <Part title="Pages"><TimeLine items={person!.pages!.map((page, i) => ({ id: `${page.at}-${i}`, text: page.title || pageName(page.url), time: ago(page.at, now) }))} /></Part>}
        {person?.summary && <Part title="Summary by the AI"><p dir="auto" className="m-0 text-sm text-[var(--text-primary)]">{person.summary.text}</p></Part>}
        {Boolean(person?.earlier_chats?.length) && <Part title="Earlier chats"><TimeLine items={person!.earlier_chats!.map(chat => ({ id: chat.session_id, text: chat.last_message, time: ago(chat.started_at, now) }))} /></Part>}
    </div>;
}
