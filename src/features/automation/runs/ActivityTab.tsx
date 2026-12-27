import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { BarList, Card, CardStat, CardTitle } from '@cluaiz/ui/display';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { Activity, CalendarDays, ChevronLeft, ChevronRight, CircleAlert } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { Calendar, Dropdown } from '@cluaiz/ui/select';
import { DataTable, dayOf, monthBeside, monthOf, monthWords, startOf, type DataColumn } from '@cluaiz/ui/table';
import { activityApi, type ActivityLine, type ActivityModelTotals, type ActivityTotals } from '../../../api/engine/system';
import { chatRecordsApi, type SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import { errorMessage } from '../../../api/client/errors';
import { formatDuration } from '../../chat/hooks/useChatTelemetry';
import type { Filters } from '../automationRoute';
import { FiltersInUse, LoadProblem, NARROW, NothingFound, SearchBox, useWidth, type UsedFilter } from '../listParts';
import { PlaceLabel } from '../places/PlaceChooser';
import type { Place } from '../places/places';
import { KIND_WORDS, dayBeside, daySummary, failedLine, filterLines, kindWord, lineText, linesOf, originOf, utcDaysOf } from './activity';

const MONTH = /^\d{4}-\d\d$/, DAY = /^\d{4}-\d\d-\d\d$/;
const clock = (ts: string) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const tokens = (line: ActivityLine) => (line.input_tokens ?? 0) + (line.output_tokens ?? 0);
const dayWords = (day: string, today: string) => day === today ? 'Today' : day === dayBeside(today, -1) ? 'Yesterday' : startOf(day).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** What the AI did, one day or one month at a time (`activity.day`, `activity.month`): models, tools, files, git, automations, chats */
export function ActivityTab({ places, all, home, filters, onFilter }: { places: Place[]; all: boolean; home: string | null; filters: Filters; onFilter: (change: Filters) => void }) {
    const [today] = useState(() => dayOf(new Date())), thisMonth = monthOf(startOf(today));
    const month = MONTH.test(filters.time ?? '') ? filters.time! : null, day = DAY.test(filters.time ?? '') ? filters.time! : today;
    const show = (time: string) => onFilter({ time: time === today ? undefined : time });
    const later = month ? monthBeside(month, 1, Date.now()) : day < today ? dayBeside(day, 1) : null;
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-sm px-md pt-sm">
            <Tabs variant="segment" size="sm" aria-label="Show a day or a month" overflow={false} value={month ? 'month' : 'day'} items={[{ id: 'day', label: 'Day' }, { id: 'month', label: 'Month' }]}
                onChange={next => next === 'month' ? onFilter({ time: day.slice(0, 7), q: undefined, what: undefined }) : show(month === thisMonth || !month ? today : `${month}-01`)} />
            <span className="flex items-center gap-xs">
                <IconButton size="sm" aria-label={month ? 'Month before' : 'Day before'} onClick={() => show(month ? monthBeside(month, -1, Date.now())! : dayBeside(day, -1))}><ChevronLeft size={16} /></IconButton>
                {month ? <span role="status" className="min-w-32 text-center text-sm font-semibold text-[var(--text-primary)]">{monthWords(month)}</span>
                    : <Dropdown trigger="chip" size="sm" popupRole="dialog" icon={CalendarDays} label={dayWords(day, today)} aria-label={`Day: ${dayWords(day, today)}`}>
                        {({ close }) => <Calendar mode="single" date={startOf(day)} maxDate={startOf(today)} onDateChange={date => { close(); show(dayOf(date)); }} />}
                    </Dropdown>}
                <IconButton size="sm" aria-label={month ? 'Month after' : 'Day after'} disabled={!later} onClick={() => later && show(later)}><ChevronRight size={16} /></IconButton>
            </span>
            {!month && day !== today && <Button size="sm" variant="ghost" onClick={() => show(today)}>Today</Button>}
        </div>
        {month ? <Month month={month} all={all} /> : <Day key={day} day={day} today={day === today} places={places} all={all} home={home} filters={filters} onFilter={onFilter} />}
    </div>;
}

function Day({ day, today, places, all, home, filters, onFilter }: { day: string; today: boolean; places: Place[]; all: boolean; home: string | null; filters: Filters; onFilter: (change: Filters) => void }) {
    const box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < NARROW;
    const [lines, setLines] = useState<ActivityLine[] | null>(null), [chats, setChats] = useState<Map<string, SessionHeader>>(new Map());
    const [error, setError] = useState(''), [chatsError, setChatsError] = useState(''), [round, setRound] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setError('');
        Promise.all(utcDaysOf(day).map(date => activityApi.day(date, controller.signal))).then(days => setLines(linesOf(day, days.flatMap(one => one.lines))))
            .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        // The chats give the lines a name and a place; without them the lines are still shown
        chatRecordsApi.list(undefined, undefined, controller.signal).then(({ sessions }) => { setChats(new Map(sessions.map(chat => [chat.id, chat]))); setChatsError(''); })
            .catch(reason => { if (!controller.signal.aborted) setChatsError(errorMessage(reason)); });
        return () => controller.abort();
    }, [day, round]);
    const nameOf = (id: string | null) => id === null ? 'Personal' : places.find(place => place.home === id)?.name ?? id;
    const here = useMemo(() => filterLines(lines ?? [], all ? {} : { home }, chats), [lines, all, home, chats]);
    const shown = useMemo(() => filterLines(here, { what: filters.what, q: filters.q }, chats), [here, filters.what, filters.q, chats]);
    const kinds = [...new Set([...Object.keys(KIND_WORDS).filter(kind => here.some(line => line.kind === kind)), ...here.map(line => line.kind)])];
    const used: UsedFilter[] = [...(filters.q ? [{ label: `Search: ${filters.q}`, onRemove: () => onFilter({ q: undefined }) }] : []), ...(filters.what ? [{ label: kindWord(filters.what), onRemove: () => onFilter({ what: undefined }) }] : [])];
    const clear = () => onFilter({ q: undefined, what: undefined }), again = () => setRound(round + 1);
    const columns = useMemo<DataColumn<ActivityLine>[]>(() => {
        const what = (line: ActivityLine) => <span className="flex min-w-0 items-center gap-xs truncate text-[var(--text-primary)]" title={line.path ?? lineText(line)}>
            {failedLine(line) && <CircleAlert className="h-3.5 w-3.5 shrink-0 text-[var(--status-error)]" aria-label="Failed" />}<span className="truncate">{lineText(line)}</span></span>;
        const from = (line: ActivityLine) => { const origin = originOf(line, chats); return <span className="truncate text-[var(--text-secondary)]">{origin.chat ? origin.chat.title || 'Chat without a name' : ''}</span>; };
        const spot = (line: ActivityLine) => { const origin = originOf(line, chats); return origin.home === undefined ? <span /> : <PlaceLabel name={nameOf(origin.home)} personal={origin.home === null} />; };
        const time = (line: ActivityLine) => <span className="tabular-nums text-[var(--text-muted)]">{clock(line.ts)}</span>;
        if (narrow) return [{ id: 'line', label: 'Activity', width: 300, render: line => <span className="flex min-w-0 flex-1 flex-col gap-xs"><span className="flex min-w-0 gap-sm"><span className="flex-1 truncate font-medium text-[var(--text-primary)]">{kindWord(line.kind)}</span>{time(line)}</span><span className="flex min-w-0 text-sm">{what(line)}</span></span> }];
        return [
            { id: 'time', label: 'Time', width: 100, render: time },
            { id: 'kind', label: 'What', width: 150, render: line => <span className="truncate text-[var(--text-primary)]">{kindWord(line.kind)}</span> },
            { id: 'text', label: 'With', width: 240, render: what },
            { id: 'chat', label: 'Chat', width: 190, render: from },
            ...(all ? [{ id: 'place', label: 'Place', width: 140, render: spot }] : []),
            { id: 'tokens', label: 'Tokens', width: 90, align: 'end' as const, title: 'Pieces of text that the model read and wrote', render: line => <span className="tabular-nums text-[var(--text-secondary)]">{tokens(line) ? tokens(line).toLocaleString() : ''}</span> },
            { id: 'took', label: 'Took', width: 80, align: 'end' as const, render: line => <span className="tabular-nums text-[var(--text-secondary)]">{line.ms ? formatDuration(line.ms) : ''}</span> },
        ];
    }, [narrow, all, chats, places]); // eslint-disable-line react-hooks/exhaustive-deps

    return <div ref={box} className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 space-y-sm border-b border-[var(--border-color)] px-md py-sm">
            <div className="flex flex-wrap items-center gap-sm">
                <SearchBox value={filters.q ?? ''} onChange={q => onFilter({ q: q || undefined })} placeholder="Search this day" />
                <Dropdown trigger="chip" size="sm" select="single" label="Kind" aria-label="Kind" badge={filters.what ? 1 : 0} searchable={false} value={filters.what ?? ''}
                    options={[{ value: '', label: 'Everything' }, ...kinds.map(kind => ({ value: kind, label: kindWord(kind) }))]} onChange={value => onFilter({ what: value || undefined })} />
            </div>
            <FiltersInUse filters={used} onClear={clear} />
            {here.length > 0 && !narrow && <p className="truncate text-sm text-[var(--text-muted)]" title={daySummary(here)}>{daySummary(here)}</p>}
            {chatsError && <LoadProblem small text={`The names of the chats could not be read, so lines may miss their chat and place. ${chatsError}`} onAgain={again} />}
        </div>
        <DataTable<ActivityLine> aria-label="Activity of the day" className="min-h-0 flex-1" columns={columns} layout={narrow ? 'list' : 'table'} rowCount={shown.length} getRow={at => shown[at]} rowKey={line => `${line.ts}/${line.kind}/${line.session ?? ''}/${line.tool ?? line.path ?? ''}`}
            listKey={`${day} ${filters.q} ${filters.what}`} loading={!lines && !error} error={error && <LoadProblem text={error} onAgain={again} />}
            empty={used.length && here.length ? <NothingFound what="activity" filters={used} onClear={clear} />
                : <EmptyState icon={<Activity />} title={`Nothing was done ${today ? 'today' : 'on this day'}${all ? '' : ` in ${nameOf(home)}`}`} description="Each time the AI asks a model, uses a tool, changes a file or runs an automation, it is written down here." />} />
        {shown.length > 0 && <div className="flex min-h-10 shrink-0 items-center border-t border-[var(--border-color)] px-md text-sm tabular-nums text-[var(--text-muted)]" role="status">{shown.length === here.length ? `${here.length.toLocaleString()} actions` : `${shown.length.toLocaleString()} of ${here.length.toLocaleString()} actions`}</div>}
    </div>;
}

function Month({ month, all }: { month: string; all: boolean }) {
    const [totals, setTotals] = useState<ActivityTotals | null>(null), [error, setError] = useState(''), [round, setRound] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        setTotals(null); setError('');
        activityApi.month(month, controller.signal).then(answer => setTotals(answer.totals)).catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, [month, round]);
    if (error) return <LoadProblem text={error} onAgain={() => setRound(round + 1)} />;
    if (!totals) return <PageSkeleton variant="workspace" label="Reading the month" />;
    if (!totals.actions) return <EmptyState icon={<Activity />} title={`Nothing was done in ${monthWords(month)}`} description="Choose another month." />;
    const list = (title: string, rows: Record<string, ActivityModelTotals>, unit: string) => {
        const sorted = Object.entries(rows).sort((a, b) => b[1].actions - a[1].actions);
        return sorted.length > 0 && <Card padding="md" className="space-y-md"><CardTitle className="text-base">{title}</CardTitle>
            <BarList items={sorted.slice(0, 12).map(([id, row]) => ({ id, label: id, value: row.actions, text: `${row.actions.toLocaleString()} ${unit}` }))} />
            {sorted.length > 12 && <p className="text-sm text-[var(--text-muted)]">{sorted.length - 12} more with fewer {unit}</p>}</Card>;
    };
    return <div className="custom-scrollbar min-h-0 flex-1 space-y-md overflow-y-auto p-md">
        <div className="grid grid-cols-2 gap-md lg:grid-cols-4">
            {[['Model calls', totals.kinds.model_call], ['Tools used', totals.kinds.tool_call], ['Files changed', totals.kinds.file_change], ['Automation runs', totals.kinds.automation_run]].map(([label, value]) =>
                <Card key={label as string}><CardStat label={label as string} value={Number(value ?? 0).toLocaleString()} /></Card>)}
        </div>
        <p className="text-sm text-[var(--text-muted)]">{totals.input_tokens.toLocaleString()} tokens read and {totals.output_tokens.toLocaleString()} written by models.{all ? '' : ' The month counts every place together.'} Months begin and end in UTC time.</p>
        <div className="grid grid-cols-1 gap-md xl:grid-cols-2">{list('Automations', totals.automations, 'runs')}{list('Models', totals.models, 'calls')}</div>
    </div>;
}
