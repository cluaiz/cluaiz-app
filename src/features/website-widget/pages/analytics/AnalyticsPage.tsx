import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ChatChart, type ChartData } from '@cluaiz/ui/chat';
import { AreaStrip, Badge, BarList, Card, FactList, type BarListItem } from '@cluaiz/ui/display';
import { EmptyState, Skeleton } from '@cluaiz/ui/feedback';
import { ChartLine, Gauge, Search } from '@cluaiz/ui/icon/lucide';
import { Input } from '@cluaiz/ui/input';
import { PageBar } from '@cluaiz/ui/layout';
import { DataTable, PeriodFilter, type DataColumn, type Period } from '@cluaiz/ui/table';
import { useThemeStore } from '../../../../store/ui/useThemeStore';
import { USUAL_ANALYTICS, deviceName, placeName, type Analytics, type AnalyticsPart, type AnalyticsSettings, type PageCount, type TotalId } from '../../data/analyticsRecords.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { useNow, useSource, useWidth } from '../inbox/useInbox.ts';
import { compareText, durationText, numberText } from '../reports/blockText.ts';
import { groupName, stepName } from '../reports/measures.ts';
import { titlesOf } from '../reports/reader.ts';
import { daysOf, spanOf, type Span } from '../reports/reportShape.ts';
import { share } from '../reports/reportText.ts';
import { LevelDialog } from './LevelDialog';
import { LEVELS, PART_NAMES, TOTALS, attention, hasColumn, shownPages, timeLabels, type PageSort } from './analyticsText.ts';
import { requestOf, useAnalytics, useLive } from './useAnalytics.ts';

export interface AnalyticsPageProps {
    /** The setting of the widget on the server; null when the server has none */
    settings: AnalyticsSettings | null;
    onSaveSettings(settings: AnalyticsSettings): Promise<void>;
    readOnly?: boolean;
    /** Begin with this page of the website, or with the choice of the level */
    startPage?: string;
    startLevel?: boolean;
    /** The days of the number that was pressed */
    startPeriod?: Period;
    onOpenInstall(): void;
}

export function AnalyticsPage(props: AnalyticsPageProps) {
    const source = useSource();
    return source ? <AnalyticsView key={source.sample ? 'sample' : 'server'} {...props} source={source} /> : <PageBar title="Analytics" />;
}

const ALL: AnalyticsPart[] = ['totals', 'by_time', 'pages', 'sources', 'devices', 'places', 'path', 'engagement'], ONE: AnalyticsPart[] = ['totals', 'by_time', 'pages', 'sections'];

function AnalyticsView({ source, settings: saved, onSaveSettings, readOnly = false, startPage, startLevel = false, startPeriod, onOpenInstall }: AnalyticsPageProps & { source: WidgetSource }) {
    const [span, setSpan] = useState<Span>(() => (startPeriod ? spanOf(startPeriod) : { kind: 'days', days: 30 })), [page, setPage] = useState<string | null>(startPage ?? null), [round, setRound] = useState(0), [choosing, setChoosing] = useState(startLevel);
    const [sampleSettings, setSampleSettings] = useState(source.sampleAnalytics?.read()), kept = sampleSettings ?? saved;
    const now = useNow(source), today = new Date(now).toDateString(), days = useMemo(() => daysOf(span, now), [span, today]); // eslint-disable-line react-hooks/exhaustive-deps
    const { data, page: about, error, loading } = useAnalytics(source, requestOf(days, page === null ? ALL : ONE, page ?? undefined), round), settings = kept ?? (data && !source.sample ? USUAL_ANALYTICS : null), live = useLive(source, data?.level === 'live' && page === null);
    const box = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < 640;
    useEffect(() => { scroller.current?.scrollTo(0, 0); }, [page]);
    const save = async (next: AnalyticsSettings) => {
        if (source.sampleAnalytics) { await source.sampleAnalytics.save(next); setSampleSettings(next); } else await onSaveSettings(next);
        setRound(at => at + 1);
    };
    const titles = useMemo(() => titlesOf(data?.pages ?? []), [data]);
    const level = data?.level ?? settings?.level, choose = settings ? () => setChoosing(true) : undefined, title = page === null ? 'Analytics' : data?.pages?.find(one => one.page === page)?.title ?? page;
    // A page that was open before belongs to other numbers until its own are here
    const mine = about === (page ?? undefined) ? data : null;

    return <>
        <PageBar title={<span dir="auto">{title}</span>} onBack={page === null ? undefined : () => setPage(null)} backLabel="All pages" actions={<>{source.sample && <Badge size="sm" tone="warning">{narrow ? 'Sample' : 'Sample data'}</Badge>}
            {level && !error && <Button size="sm" variant="outline" disabled={!choose} title={choose ? 'How much is counted' : 'This server does not let the App choose the level'} onClick={choose}><Gauge size={14} aria-hidden="true" />{narrow ? LEVELS[level].label : `Level: ${LEVELS[level].label}`}</Button>}<AskAi /></>} />
        <div ref={box} className="flex min-h-0 flex-1 flex-col">
            {error ? error instanceof NotSupported
                ? <div className="flex flex-1 items-center justify-center"><EmptyState icon={<ChartLine />} title="This server does not count visits yet" description="Chats and leads come from your server already. Visits, pages and sources need a newer version of it. After the update this page fills by itself, and you choose how much is counted." action={<Button size="sm" onClick={() => setRound(at => at + 1)}>Try again</Button>} /></div>
                : <NotConnected what="Website numbers" error={error} onAgain={() => setRound(at => at + 1)} onOpenInstall={onOpenInstall} />
                : data?.level === 'off' ? <div className="flex flex-1 items-center justify-center"><EmptyState icon={<Gauge />} title="Visits are not counted" description="The level of this widget is Off. Basic is enough for visits, pages and sources, and is very little work for the server." action={choose && <Button size="sm" onClick={choose}>Choose a level</Button>} /></div>
                    : <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" aria-busy={loading}><div className="mx-auto flex max-w-6xl flex-col gap-lg p-lg">
                        <div className="flex flex-wrap items-center gap-md"><PeriodFilter label="Time" now={now} value={span} onChange={period => setSpan(spanOf(period))} />{mine && <Remarks data={mine} />}</div>
                        {live && <LiveNow live={live} titles={titles} onOpenPage={setPage} />}
                        <Totals data={mine} />
                        {page === null ? <>
                            <Pages pages={mine?.pages ?? null} narrow={narrow} onOpen={setPage} />
                            <div className="grid gap-lg md:grid-cols-2">
                                <Part part="path" data={mine} onChoose={choose} says="How many go on at each step.">{({ path = [] }) => ways(path)}</Part>
                                <Part part="sources" data={mine} onChoose={choose} says="Visits, and the chats that came from them.">{({ sources = [] }) => sources.map((one, at): BarListItem => ({ id: String(at), label: one.medium ? `${one.source}, ${one.medium}` : one.source, value: one.visits, text: `${one.visits.toLocaleString()} visits, ${one.chats.toLocaleString()} ${one.chats === 1 ? 'chat' : 'chats'}` }))}</Part>
                                <Part part="devices" data={mine} onChoose={choose}>{({ devices = [] }) => parts(devices.map(one => ({ label: deviceName(one), count: one.visits })))}</Part>
                                <Part part="places" data={mine} onChoose={choose} says="From the time zone of the browser, so only roughly.">{({ places = [] }) => parts(places.map(one => ({ label: placeName(one.place), count: one.visits })))}</Part>
                                <Part part="engagement" data={mine} onChoose={choose} says="How long people stay.">{({ engagement }) => parts((engagement?.seconds_in_visit ?? []).map(one => ({ label: groupName(one, 'seconds'), count: one.count })))}</Part>
                            </div></>
                            : <div className="grid items-start gap-lg md:grid-cols-2"><Attention data={mine} onChoose={choose} />
                                <PageFacts one={mine?.pages?.find(one => one.page === page) ?? null} loading={!mine} /></div>}
                    </div></div>}
        </div>
        {choosing && settings && <LevelDialog settings={settings} readOnly={readOnly} onSave={save} onClose={() => setChoosing(false)} />}
    </>;
}

const parts = (rows: { label: string; count: number }[]): BarListItem[] => { const all = rows.reduce((sum, one) => sum + one.count, 0); return rows.map(({ label, count }, at) => ({ id: String(at), label, value: count, text: `${count.toLocaleString()}, ${share(count, all)}` })); };
const ways = (path: NonNullable<Analytics['path']>): BarListItem[] => path.map(({ step, count }, at) => ({ id: step, label: stepName(step), value: count, text: at ? `${count.toLocaleString()}, ${share(count, path[at - 1].count)} of the step before` : count.toLocaleString() }));

function Remarks({ data: { sampled_percent: percent, dropped, level, without_consent: without } }: { data: Analytics }) {
    const said = [percent < 100 && (level === 'detailed' || level === 'live') && `Parts of pages and the length of visits come from ${percent}% of the visits.`,
        without > 0 && `${without.toLocaleString()} ${without === 1 ? 'visit has' : 'visits have'} no details, because the visitor did not agree.`, dropped > 0 && `${dropped.toLocaleString()} ${dropped === 1 ? 'message was' : 'messages were'} left out while the server was busy with chats.`].filter(Boolean);
    return said.length ? <p className="m-0 text-sm text-[var(--text-secondary)]">{said.join(' ')}</p> : null;
}

function Titled({ title, says, children }: { title: string; says?: ReactNode; children: ReactNode }) {
    return <Card padding="md" className="min-w-0"><div><h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">{title}</h2>{says && <p className="m-0 text-xs text-[var(--text-secondary)]">{says}</p>}</div>{children}</Card>;
}
const NotHere = ({ onChoose }: { onChoose?: () => void }) => <div className="text-sm text-[var(--text-secondary)]"><p className="m-0">The level {LEVELS.basic.label} does not keep this. {LEVELS.detailed.label} does.</p>{onChoose && <Button className="mt-sm" size="sm" variant="outline" onClick={onChoose}>Choose a level</Button>}</div>;
const FEW = 6;

/** One part of the answer as lying bars. A part this level does not keep says so; it is never drawn as zero. */
function Part({ part, data, says, onChoose, children }: { part: AnalyticsPart; data: Analytics | null; says?: string; onChoose?: () => void; children(data: Analytics): BarListItem[] }) {
    const [all, setAll] = useState(false), rows = data ? children(data) : [];
    // The way begins with everybody. The others are parts of all visits, so a full bar is all of them.
    const max = part === 'path' ? rows[0]?.value : rows.reduce((sum, row) => sum + row.value, 0);
    return <Titled title={PART_NAMES[part]!} says={says}>{!data ? <Skeleton className="h-40" /> : data.not_kept.includes(part) ? <NotHere onChoose={onChoose} /> : data[part] === undefined ? <p className="m-0 text-sm text-[var(--text-secondary)]">This server does not send it yet.</p>
        : rows.length === 0 ? <p className="m-0 text-sm text-[var(--text-secondary)]">Nothing in this time.</p> : <div><BarList items={all ? rows : rows.slice(0, FEW)} max={max} />{rows.length > FEW && <Button className="mt-sm" size="sm" variant="ghost" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</Button>}</div>}</Titled>;
}

function LiveNow({ live: { now, pages }, titles, onOpenPage }: { titles: ReadonlyMap<string, string>; live: { now: number; pages: { page: string; visitors: number }[] }; onOpenPage(page: string): void }) {
    return <Card padding="md" role="region" aria-label="On the website now"><div className="flex flex-wrap items-center gap-x-xl gap-y-md">
        <div className="shrink-0"><span className="flex items-center gap-sm text-sm text-[var(--text-secondary)]"><span aria-hidden="true" className="size-2 rounded-full bg-[var(--status-success)]" />On the website now</span><span className="text-3xl font-semibold leading-tight tabular-nums text-[var(--text-primary)]">{now.toLocaleString()}</span></div>
        <ul className="m-0 flex min-w-0 flex-1 list-none flex-wrap gap-sm p-0">{pages.slice(0, 6).map(one => <li key={one.page} className="min-w-0 max-w-full"><Button size="sm" variant="outline" className="max-w-full" title={one.page} onClick={() => onOpenPage(one.page)}><span dir="auto" className="truncate">{titles.get(one.page) ?? one.page}</span><b className="tabular-nums">{one.visitors.toLocaleString()}</b></Button></li>)}</ul>
    </div></Card>;
}

/** The numbers, and the line of the one that is chosen */
function Totals({ data }: { data: Analytics | null }) {
    const [chosen, setChosen] = useState<TotalId>('visits'), theme = useThemeStore(state => state.theme), rows = data?.by_time ?? [];
    const line = TOTALS.find(one => one.id === chosen)!, chart = useMemo((): ChartData => ({ kind: 'area', title: line.label, unit: '', axis: 'Time', labels: timeLabels(rows), series: [{ name: line.label, values: rows.map(one => one[line.line!]) }] }), [rows, line]);
    if (!data) return <Card padding="md"><Skeleton className="h-16" /><Skeleton className="h-64" /></Card>;
    return <Card padding="md">
        <div className="@container"><div className="grid grid-cols-2 gap-xs @lg:grid-cols-4 @4xl:grid-cols-7">{TOTALS.map(({ id, label, unit, line: own }) => {
            const number = data.totals?.[id];
            if (!number) return null;
            const scale = unit === 'duration' ? 1000 : 1, change = compareText(number.value, number.before, { unit, good: 'more' });
            const text = <><span className="block text-sm text-[var(--text-secondary)]">{label}</span><span className="block text-2xl font-semibold tabular-nums text-[var(--text-primary)]">{numberText(number.value * scale, unit)}</span>
                {change && <Badge size="sm" tone={change.tone} title={`${numberText((number.before ?? 0) * scale, unit)} in as many days before`}>{change.text}</Badge>}</>;
            return own && rows.length > 0 ? <Button key={id} variant="bare" type="button" data-no-press aria-pressed={chosen === id} title={`Show ${label.toLowerCase()} in the chart`} onClick={() => setChosen(id)} className="state-layer cursor-pointer rounded-md p-sm text-left">{text}</Button> : <div key={id} className="p-sm">{text}</div>;
        })}</div></div>
        {rows.length > 0 && <div><h2 className="m-0 mb-xs px-sm text-sm font-medium text-[var(--text-secondary)]">{line.label} over time</h2><ChatChart frame={false} data={chart} themeKey={theme} /></div>}
    </Card>;
}

const number = (value: number | null | undefined, text: (value: number) => string = one => one.toLocaleString()) => (value === null || value === undefined ? '-' : text(value));
const named = ({ page, title }: PageCount) => <span className="flex min-w-0 flex-col leading-tight"><span dir="auto" className="truncate text-[var(--text-primary)]">{title ?? page}</span>{title && <span className="truncate text-xs text-[var(--text-secondary)]">{page}</span>}</span>;

function Pages({ pages, narrow, onOpen }: { pages: PageCount[] | null; narrow: boolean; onOpen(page: string): void }) {
    const [search, setSearch] = useState(''), [sort, setSort] = useState<PageSort>({ column: 'views', direction: 'desc' }), rows = useMemo(() => shownPages(pages ?? [], search, sort), [pages, search, sort]);
    const detail = pages ? hasColumn(pages, 'seconds_in_sight') || hasColumn(pages, 'scroll_percent') : true, columns = useMemo((): DataColumn<PageCount>[] => {
        const count = (id: keyof PageCount, label: string, render: (row: PageCount) => ReactNode, title?: string): DataColumn<PageCount> => ({ id, label, width: id === 'opened_widget' ? 124 : id === 'seconds_in_sight' ? 104 : 90, align: 'end', sortable: true, render: row => <span className="tabular-nums">{render(row)}</span>, title });
        if (narrow) return [{ id: 'page', label: 'Page', width: 200, render: named }, { ...count('views', 'Views', row => <span className="flex flex-col leading-tight"><span className="text-[var(--text-primary)]">{number(row.views)} views</span><span className="text-xs">{!row.seconds_in_sight ? `${number(row.chats)} chats` : durationText(row.seconds_in_sight * 1000)}</span></span>), width: 110 }];
        return [{ id: 'page', label: 'Page', width: 230, sortable: true, render: named }, count('views', 'Views', row => number(row.views)), count('visitors', 'Visitors', row => number(row.visitors)),
            ...(detail ? [count('seconds_in_sight', 'In sight', row => number(row.seconds_in_sight, one => durationText(one * 1000)), 'How long the page is really looked at, on average'), count('scroll_percent', 'Scrolled', row => number(row.scroll_percent, one => `${Math.round(one)}%`), 'How much of the page is seen, on average'), count('left_here', 'Left here', row => number(row.left_here), 'Visits that ended on this page')] : []),
            count('opened_widget', 'Chat opened', row => number(row.opened_widget)), count('chats', 'Chats', row => number(row.chats)), count('leads', 'Leads', row => number(row.leads))];
    }, [narrow, detail]);
    return <Card padding="none" className="min-w-0"><div className="flex flex-wrap items-center gap-md p-lg pb-0"><div className="min-w-0 flex-1 basis-48"><h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Pages</h2><p className="m-0 text-xs text-[var(--text-secondary)]">Open a page to see where attention goes on it.</p></div>
        {(pages?.length ?? 0) > FEW && <div className="w-56 max-w-full"><Input sizeVariant="sm" aria-label="Search a page" placeholder="Search a page" leftIcon={<Search size={14} aria-hidden="true" />} value={search} clearable onClear={() => setSearch('')} onChange={event => setSearch(event.target.value)} /></div>}</div>
        {/* A high list scrolls in itself; a short one is as high as its rows */}
        <div className="overflow-hidden rounded-b-[inherit]" style={{ height: `calc(var(--control-h-md) * ${narrow ? Math.min(8, Math.max(3, rows.length)) * 1.5 : Math.min(10, Math.max(3, rows.length)) + 1.2})` }}>
            <DataTable<PageCount> aria-label="Pages of the website" columns={columns} rowCount={rows.length} getRow={at => rows[at]} rowKey={row => row.page} layout={narrow ? 'list' : 'table'} sort={sort} onSortChange={setSort} listKey={`${search} ${sort.column} ${sort.direction}`} loading={!pages} onRowOpen={row => onOpen(row.page)}
                empty={<EmptyState title={search ? 'No page with these words' : 'No page was opened in this time'} />} /></div></Card>;
}

function PageFacts({ one, loading }: { one: PageCount | null; loading: boolean }) {
    return <Titled title="How it is read" says="Of everybody who opened this page.">{loading ? <Skeleton className="h-40" /> : <FactList emptyText="Not known" items={[
        { label: 'Address', value: one && <span className="[overflow-wrap:anywhere]">{one.page}</span> }, { label: 'Looked at, on average', value: one?.seconds_in_sight ? durationText(one.seconds_in_sight * 1000) : null },
        { label: 'Seen of the page, on average', value: one?.scroll_percent ? `${Math.round(one.scroll_percent)}%` : null }, { label: 'Visits that ended here', value: one?.left_here == null ? null : one.left_here.toLocaleString() }]} />}</Titled>;
}

function Attention({ data, onChoose }: { data: Analytics | null; onChoose?: () => void }) {
    const { items, most } = attention(data?.sections ?? []);
    return <Titled title={PART_NAMES.sections!} says={most ? <>People look the longest at <b className="font-semibold text-[var(--text-primary)]">{most}</b>. It stands first.</> : 'The parts that people look at the longest stand first.'}>{!data ? <Skeleton className="h-64" /> : data.not_kept.includes('sections') ? <NotHere onChoose={onChoose} />
        : items.length === 0 ? <p className="m-0 text-sm text-[var(--text-secondary)]">No part of this page was seen in this time.</p> : <><AreaStrip aria-label="Parts of the page, the longest looked at first" items={items} /><p className="m-0 text-xs text-[var(--text-secondary)]">The stronger the colour, the longer it is looked at.</p></>}</Titled>;
}
