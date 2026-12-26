import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Avatar, Badge, Card } from '@cluaiz/ui/display';
import { Skeleton } from '@cluaiz/ui/feedback';
import { Clock } from '@cluaiz/ui/icon/lucide';
import type { ChatRow } from '../../data/chatRecords.ts';
import type { Lead } from '../../data/leadRecords.ts';
import type { PageAnswer } from '../../data/page.ts';
import { problemText } from '../../shared/problemText.ts';
import { ago, rowView } from '../inbox/inboxText.ts';
import { leadName } from '../leads/leadCells';
import { followText, formName } from '../leads/leadsText.ts';
import type { useForms } from '../leads/useLeads.ts';

export interface First<Row> { answer: PageAnswer<Row> | null; error?: Error }
/** The first rows of a list. The old ones stay while new ones are read. */
export function useFirst<Row>(read: (signal: AbortSignal) => Promise<PageAnswer<Row>>, round: number, key = ''): First<Row> {
    const [state, setState] = useState<First<Row>>({ answer: null });
    useEffect(() => {
        const stop = new AbortController();
        read(stop.signal).then(answer => { if (!stop.signal.aborted) setState({ answer }); }, error => { if (!stop.signal.aborted) setState({ answer: null, error }); });
        return () => stop.abort();
    }, [round, key]); // eslint-disable-line react-hooks/exhaustive-deps
    return state;
}

/** Some rows to work from; the whole list is one press away */
function ListCard<Row>({ title, read: { answer, error }, none, onOpenAll, children }: { title: string; read: First<Row>; none: string; onOpenAll(): void; children(row: Row): ReactNode }) {
    return <Card padding="md" className="h-full"><div className="flex items-center gap-sm"><h2 className="m-0 min-w-0 flex-1 text-base font-semibold text-[var(--text-primary)]">{title}</h2>
        {Boolean(answer?.rows.length) && <Button size="sm" variant="ghost" aria-label={`Open all: ${title}`} onClick={onOpenAll}>Open all</Button>}</div>
        {error ? <p className="m-0 text-sm text-[var(--text-secondary)]">{problemText(error)}</p>
            : !answer ? <div role="status" aria-label={`Loading: ${title}`} className="flex flex-col gap-sm">{[0, 1, 2].map(at => <Skeleton key={at} className="h-12" />)}</div>
            : answer.rows.length === 0 ? <p className="m-0 text-sm text-[var(--text-secondary)]">{none}</p> : <div className="-mx-sm">{answer.rows.map(children)}</div>}</Card>;
}

function PersonRow({ name, named, online, text, end, onOpen }: { name: string; named?: boolean; online?: boolean; text: string; end?: ReactNode; onOpen(): void }) {
    return <Button variant="bare" type="button" data-no-press onClick={onOpen} className="state-layer flex w-full cursor-pointer items-center gap-md rounded-md px-sm py-sm text-left">
        <Avatar name={named ? name : undefined} online={online} />
        <span className="min-w-0 flex-1"><span dir="auto" className="block truncate text-base font-medium text-[var(--text-primary)]">{name}</span><span dir="auto" className="block truncate text-sm text-[var(--text-secondary)]">{text}</span></span>{end}
    </Button>;
}
const When = ({ at, now }: { at: number; now: number }) => <span className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">{ago(at, now)}</span>;

export function ChatsCard({ title, read, me, now, none, onOpenChat, onOpenAll }: { title: string; read: First<ChatRow>; me: string | null; now: number; none: string; onOpenChat(sessionId: string): void; onOpenAll(): void }) {
    return <ListCard title={title} read={read} none={none} onOpenAll={onOpenAll}>{chat => {
        const row = rowView(chat, me ?? '', now);
        return <PersonRow key={chat.session_id} name={row.title} named={row.named} online={row.online} text={row.by ? `${row.by}: ${row.text}` : row.text} onOpen={() => onOpenChat(chat.session_id)}
            end={row.waiting ? <Badge size="sm" tone="warning" icon={<Clock size={12} aria-hidden="true" />} title="Waits for a person">{row.waiting}</Badge> : <When at={chat.last_activity_at} now={now} />} />;
    }}</ListCard>;
}

export function LeadsCard({ title, read, forms: { forms, known }, now, none, latest = false, onOpenLead, onOpenAll }: { title: string; read: First<Lead>; forms: ReturnType<typeof useForms>; now: number; none: string; /** When it came, in place of its next step */ latest?: boolean; onOpenLead(leadId: string): void; onOpenAll(): void }) {
    return <ListCard title={title} read={read} none={none} onOpenAll={onOpenAll}>{lead => {
        const name = leadName(lead), follow = !latest && lead.next_follow_up ? followText(lead.next_follow_up, now) : null;
        return <PersonRow key={lead.id} name={name.text} named={name.known && Boolean(lead.name?.trim())} text={lead.form_id ? formName(forms ?? [], lead.form_id, known) : 'From the chat'} onOpen={() => onOpenLead(lead.id)}
            end={follow ? <Badge size="sm" tone={follow.tone ?? 'neutral'}>{follow.text}</Badge> : <When at={lead.created_at} now={now} />} />;
    }}</ListCard>;
}
