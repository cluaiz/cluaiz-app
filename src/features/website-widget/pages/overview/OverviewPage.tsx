import { useEffect, useState, type ReactNode } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Avatar, Badge } from '@cluaiz/ui/display';
import { Skeleton } from '@cluaiz/ui/feedback';
import { Clock, RefreshCw } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';
import type { PageAnswer } from '../../data/page.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { NotConnected } from '../../shared/NotConnected';
import { problemText } from '../../shared/problemText.ts';
import { rowView } from '../inbox/inboxText.ts';
import { useNews, useNow, useSource } from '../inbox/useInbox.ts';
import { leadName } from '../leads/leadCells';
import type { PageView } from '../leads/leadsQuery.ts';
import { followText, formName } from '../leads/leadsText.ts';
import { useForms } from '../leads/useLeads.ts';
import { Numbers, NumbersWaiting } from '../reports/ReportParts';
import { lastDays } from '../reports/reportText.ts';
import { useReport } from '../reports/useReport.ts';
import { dueQuery, waitingQuery, waitingTitle } from './overviewText.ts';

export interface OverviewPageProps {
    userId?: string;
    /** The widget is switched off, so no visitor sees it */
    paused?: boolean;
    onOpenInbox(): void;
    onOpenChat(sessionId: string): void;
    onOpenLead(leadId: string): void;
    onOpenLeads(view: PageView): void;
    onOpenReports(): void;
    onOpenInstall(): void;
    /** Rows of each list. The lists themselves are in Inbox and Leads. */
    rows?: number;
}

export function OverviewPage(props: OverviewPageProps) {
    const source = useSource();
    return source ? <Overview {...props} source={source} /> : <PageBar title="Overview" />;
}

interface Read<Row> { answer: PageAnswer<Row> | null; error?: Error }
/** The first rows of a list. The old ones stay while new ones are read. */
function useFirst<Row>(read: (signal: AbortSignal) => Promise<PageAnswer<Row>>, round: number, key: string): Read<Row> {
    const [state, setState] = useState<Read<Row>>({ answer: null });
    useEffect(() => {
        const stop = new AbortController();
        read(stop.signal).then(answer => { if (!stop.signal.aborted) setState({ answer }); }, error => { if (!stop.signal.aborted) setState({ answer: null, error }); });
        return () => stop.abort();
    }, [round, key]); // eslint-disable-line react-hooks/exhaustive-deps
    return state;
}

const LABELS = { visitors: 'Visitors today', chats: 'Chats today', leads: 'New leads today', won: 'Won today' };

function Overview({ source, userId, paused = false, onOpenInbox, onOpenChat, onOpenLead, onOpenLeads, onOpenReports, onOpenInstall, rows = 5 }: OverviewPageProps & { source: WidgetSource }) {
    const me = source.sampleUser ?? userId ?? null, now = useNow(source), [round, setRound] = useState(0), again = () => setRound(one => one + 1);
    const today = lastDays(now, 1), { forms, known } = useForms(source);
    const waiting = useFirst(signal => source.chats({ ...waitingQuery(), cursor: null, limit: rows }, signal), round, String(rows));
    const due = useFirst(signal => source.leads({ ...dueQuery(me), cursor: null, limit: rows }, signal), round, `${me} ${rows} ${today.to}`);
    const numbers = useReport(source, today, round), live = useNews(source, again);
    const all = [waiting.error, due.error, numbers.error];

    if (all.every(Boolean)) return <><PageBar title="Overview" />
        <NotConnected what="Chats and leads" failed={!all.every(error => error instanceof NotSupported)} error={waiting.error} onAgain={again} onOpenInstall={onOpenInstall} /></>;
    return <>
        <PageBar title="Overview" actions={<>{source.sample && <Badge size="sm" tone="warning">Sample data</Badge>}
            {!live && <IconButton size="sm" aria-label="Read again" title="Read again. This server does not send news by itself." onClick={again}><RefreshCw /></IconButton>}</>}>
            {paused && <Badge size="sm" tone="warning" dot>Paused</Badge>}</PageBar>
        <div className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto max-w-5xl p-lg">
            {!waiting.error && <h1 className="m-0 mb-lg text-3xl font-semibold leading-tight text-[var(--text-primary)]">{waiting.answer ? waitingTitle(waiting.answer) : <Skeleton className="h-8 w-72 max-w-full" />}</h1>}
            {numbers.report?.numbers ? <div className="mb-xl border-y border-[var(--border-color)] py-lg"><Numbers numbers={numbers.report.numbers} labels={LABELS} open={{ visitors: onOpenReports, chats: onOpenInbox, leads: () => onOpenLeads('new_today'), won: () => onOpenLeads('won') }} /></div>
                : numbers.phase === 'loading' && <div className="mb-xl"><NumbersWaiting /></div>}
            <div className="grid gap-xl md:grid-cols-2">
                <List title="Waiting now" read={waiting} rows={rows} none="Nobody waits for a person." more={<Button size="sm" variant="outline" onClick={onOpenInbox}>Open Inbox</Button>}>{chat => {
                    const row = rowView(chat, me ?? '', now);
                    return <PersonRow key={chat.session_id} name={row.title} named={row.named} online={row.online} text={row.by ? `${row.by}: ${row.text}` : row.text} onOpen={() => onOpenChat(chat.session_id)}
                        end={row.waiting && <Badge size="sm" tone="warning" icon={<Clock size={12} />} title="Waits for a person">{row.waiting}</Badge>} />;
                }}</List>
                <List title={me ? 'Your follow-ups' : 'Follow-ups'} read={due} rows={rows} none="No follow-up is due." more={<Button size="sm" variant="outline" onClick={() => onOpenLeads('follow_up_due')}>Open all follow-ups</Button>}>{lead => {
                    const name = leadName(lead), follow = lead.next_follow_up ? followText(lead.next_follow_up, now) : null;
                    return <PersonRow key={lead.id} name={name.text} named={name.known && Boolean(lead.name?.trim())} text={lead.form_id ? formName(forms ?? [], lead.form_id, known) : 'From the chat'} onOpen={() => onOpenLead(lead.id)}
                        end={follow && <Badge size="sm" tone={follow.tone ?? 'neutral'}>{follow.text}</Badge>} />;
                }}</List>
            </div>
        </div></div>
    </>;
}

function List<Row>({ title, read: { answer, error }, rows, none, more, children }: { title: string; read: Read<Row>; rows: number; none: string; more: ReactNode; children(row: Row): ReactNode }) {
    return <section className="min-w-0"><h2 className="m-0 mb-sm text-lg font-semibold text-[var(--text-primary)]">{title}</h2>
        {error ? <p className="m-0 text-sm text-[var(--text-secondary)]">{problemText(error)}</p>
            : !answer ? <div role="status" aria-label={`Loading: ${title}`} className="flex flex-col gap-sm">{Array.from({ length: rows }, (_, at) => <Skeleton key={at} className="h-12" />)}</div>
            : answer.rows.length === 0 ? <p className="m-0 text-sm text-[var(--text-secondary)]">{none}</p> : <>{answer.rows.map(children)}<div className="mt-sm">{more}</div></>}</section>;
}

function PersonRow({ name, named, online, text, end, onOpen }: { name: string; named?: boolean; online?: boolean; text: string; end?: ReactNode; onOpen(): void }) {
    return <Button variant="bare" type="button" onClick={onOpen} className="state-layer flex w-full cursor-pointer items-center gap-md rounded-md px-sm py-sm text-left">
        <Avatar name={named ? name : undefined} online={online} />
        <span className="min-w-0 flex-1"><span dir="auto" className="block truncate text-base font-medium text-[var(--text-primary)]">{name}</span><span dir="auto" className="block truncate text-sm text-[var(--text-secondary)]">{text}</span></span>{end}
    </Button>;
}
