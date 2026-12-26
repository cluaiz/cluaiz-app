import { useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge, CardGrid } from '@cluaiz/ui/display';
import { EmptyState, Skeleton, toast } from '@cluaiz/ui/feedback';
import { ChartColumn, Check, Copy, MoreHorizontal, Pencil, Plus, RefreshCw, Rows3, RotateCcw, SlidersHorizontal } from '@cluaiz/ui/icon/lucide';
import { PageBar } from '@cluaiz/ui/layout';
import { Dropdown } from '@cluaiz/ui/select';
import { PeriodFilter } from '@cluaiz/ui/table';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { useNow, useSource, useWidth } from '../inbox/useInbox.ts';
import { useForms } from '../leads/useLeads.ts';
import { BlockCard } from '../reports/BlockCard';
import { BlockEditor } from '../reports/BlockEditor';
import { useFilterChoices } from '../reports/ReportFilters';
import { useReader } from '../reports/ReportsPage';
import { measureOf, type Target } from '../reports/measures.ts';
import type { Reader } from '../reports/reader.ts';
import { MOST_BLOCKS, daysOf, makeBlock, newId, spanOf, type Block } from '../reports/reportShape.ts';
import { onThisComputer } from '../reports/reportStore.ts';
import { ChatsCard, LeadsCard, useFirst } from './ListCards';
import { SetupTodo } from './SetupTodo';
import { LISTS, blockCard, cardLabel, listCard, readLayout, usualLayout, writeLayout, type Layout, type ListId, type OverviewCard } from './overviewCards.ts';
import { dueQuery, waitingQuery, waitingTitle, type Todo } from './overviewText.ts';
import { useRounds } from './useRounds.ts';

export interface OverviewPageProps {
    userId?: string;
    /** Under this name the cards are kept on this computer: one page for each widget */
    keepIn: string;
    /** The widget is switched off, so no visitor sees it */
    paused?: boolean;
    /** What is missing before visitors can chat. Nothing is shown when nothing is missing. */
    todo?: Todo[];
    onOpen(target: Target): void;
    onOpenLevel(): void;
    onOpenChat(sessionId: string): void;
    onOpenLead(leadId: string): void;
    onOpenInstall(): void;
}

export function OverviewPage(props: OverviewPageProps) {
    const source = useSource(), keepIn = source?.sample ? 'widget-overview:sample' : `widget-overview:${props.keepIn}`;
    return source ? <Overview key={keepIn} {...props} source={source} keepIn={keepIn} /> : <PageBar title="Overview" />;
}

const ROWS = 5;

function Overview({ source, userId, keepIn, paused = false, todo = [], onOpen, onOpenLevel, onOpenChat, onOpenLead, onOpenInstall }: OverviewPageProps & { source: WidgetSource }) {
    const me = source.sampleUser ?? userId ?? null, now = useNow(source), { work, numbers, live, again } = useRounds(source), box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < 640;
    const keep = useMemo(() => onThisComputer(keepIn), [keepIn]), [layout, setLayout] = useState<Layout>(() => readLayout(keep.read())), [undo, setUndo] = useState<Layout[]>([]), told = useRef(false);
    const [editing, setEditing] = useState(false), [block, setBlock] = useState<{ block: Block; isNew: boolean } | null>(null), [missing, setMissing] = useState<ReadonlySet<string>>(new Set()), [showMissing, setShowMissing] = useState(false);
    // Two readers: what waits now is asked for often and costs little, the numbers of many days are asked for seldom
    const quick = useReader(source, me, work), slow = useReader(source, me, numbers), today = new Date(now).toDateString(), days = useMemo(() => daysOf(layout.span, now), [layout.span, today]); // eslint-disable-line react-hooks/exhaustive-deps
    const waiting = useFirst(signal => source.chats({ ...waitingQuery(), cursor: null, limit: ROWS }, signal), work), due = useFirst(signal => source.leads({ ...dueQuery(me), cursor: null, limit: ROWS }, signal), work, `${me} ${today}`), forms = useForms(source);

    const put = (next: Layout, step = editing) => {
        if (step) setUndo(old => [...old.slice(-30), layout]);
        setLayout(next);
        if (keep.write(writeLayout(next)) || told.current) return;
        told.current = true;
        toast.error('This computer could not keep the change. It is there until the App is closed.');
    };
    const setCards = (cards: OverviewCard[]) => put({ ...layout, cards });
    const add = (card: OverviewCard) => setCards([...layout.cards, card]);
    const back = () => { const last = undo[undo.length - 1]; if (!last) return; setUndo(undo.slice(0, -1)); put(last, false); };
    const readerOf = (one: Block): Reader => (measureOf(one.measure).now ? quick : slow);
    const mark = (id: string, isMissing: boolean) => setMissing(old => { if (old.has(id) === isMissing) return old; const next = new Set(old); if (isMissing) next.add(id); else next.delete(id); return next; });
    const customize = () => { setUndo([]); setEditing(true); };

    if (waiting.error && due.error) return <><PageBar title="Overview" actions={<AskAi />} />
        <NotConnected what="Chats and leads" failed={!(waiting.error instanceof NotSupported && due.error instanceof NotSupported)} error={waiting.error} onAgain={again} onOpenInstall={onOpenInstall} /></>;

    const without = layout.cards.filter(card => missing.has(card.id)).length, hide = !editing && !showMissing, shown = hide ? layout.cards.filter(card => !missing.has(card.id)) : layout.cards;
    const lists = Object.keys(LISTS) as ListId[], full = layout.cards.length >= MOST_BLOCKS;
    return <>
        <PageBar title="Overview" actions={<>{source.sample && <Badge size="sm" tone="warning">{narrow ? 'Sample' : 'Sample data'}</Badge>}
            {!live && !editing && <IconButton size="sm" aria-label="Read again" title="Read again. This server does not send news by itself." onClick={again}><RefreshCw aria-hidden="true" /></IconButton>}
            {editing ? <>
                <IconButton size="sm" aria-label="Undo the last change" title="Undo" disabled={!undo.length} onClick={back}><RotateCcw aria-hidden="true" /></IconButton>
                <Dropdown trigger="icon" size="sm" icon={Plus} aria-label="Add a card" title="Add a card" align="end" disabled={full} options={[{ value: 'block', label: 'A number or a chart', icon: ChartColumn, onSelect: () => setBlock({ block: makeBlock('leads'), isNew: true }) }, { type: 'separator' },
                    ...lists.map(id => ({ value: id, label: LISTS[id], icon: Rows3, disabled: layout.cards.some(card => 'list' in card && card.list === id), onSelect: () => add(listCard(id)) }))]} />
                <Dropdown trigger="icon" size="sm" icon={MoreHorizontal} aria-label="More for the cards" title="More" align="end" options={[{ value: 'usual', label: 'Bring back the usual cards', icon: RotateCcw, onSelect: () => put(usualLayout()) }]} />
                <Button size="sm" onClick={() => setEditing(false)}><Check size={14} aria-hidden="true" />Done</Button></>
                : narrow ? <IconButton size="sm" aria-label="Customize" title="Customize" onClick={customize}><SlidersHorizontal aria-hidden="true" /></IconButton>
                    : <Button size="sm" variant="outline" onClick={customize}><SlidersHorizontal size={14} aria-hidden="true" />Customize</Button>}
            <AskAi /></>}>
            {paused && <Badge size="sm" tone="warning" dot>Paused</Badge>}</PageBar>
        <div ref={box} className="min-h-0 flex-1 overflow-y-auto"><div className="mx-auto flex max-w-6xl flex-col gap-lg p-lg">
            {!source.sample && todo.length > 0 && <SetupTodo steps={todo} />}
            <div className="flex flex-wrap items-center justify-between gap-md">
                {!waiting.error && <h1 className="m-0 text-xl font-semibold leading-tight text-[var(--text-primary)]">{waiting.answer ? waitingTitle(waiting.answer) : <Skeleton className="h-6 w-64 max-w-full" />}</h1>}
                <PeriodFilter label="Time of the numbers" now={now} value={layout.span} onChange={period => put({ ...layout, span: spanOf(period) })} /></div>
            {layout.cards.length === 0 ? <EmptyState icon={<ChartColumn />} title="No cards" description="Choose what you want to see here, or bring back the usual cards." action={<Button size="sm" onClick={() => put(usualLayout())}>Bring them back</Button>} />
                : <CardGrid aria-label="Your cards" editing={editing} items={shown.map(card => ({ ...card, label: cardLabel(card) }))}
                    onItemsChange={items => setCards(items.map(({ label: _label, ...card }): OverviewCard => ('block' in card ? { ...card, block: { ...card.block, size: card.size } } : card)))}
                    tools={card => ('block' in card ? <><IconButton size="xs" aria-label={`Change ${card.label}`} title="Change" onClick={() => setBlock({ block: card.block, isNew: false })}><Pencil aria-hidden="true" /></IconButton>
                        <IconButton size="xs" aria-label={`Copy ${card.label}`} title="Copy" disabled={full} onClick={() => { const cards = [...layout.cards]; cards.splice(cards.findIndex(one => one.id === card.id) + 1, 0, blockCard({ ...card.block, id: newId() })); setCards(cards); }}><Copy aria-hidden="true" /></IconButton></> : null)}>
                    {card => {
                        if ('block' in card) return <BlockCard block={card.block} reader={readerOf(card.block)} days={days} filters={{}} span={layout.span} onOpen={onOpen} onOpenLevel={onOpenLevel} onAgain={again} onRead={end => mark(card.id, end === 'missing')} />;
                        const chats = { me, now, onOpenChat }, leads = { forms, now, onOpenLead };
                        switch (card.list) {
                            case 'waiting': return <ChatsCard {...chats} title={card.label} read={waiting} none="Nobody waits for a person." onOpenAll={() => onOpen({ to: 'inbox', view: 'needs_person' })} />;
                            case 'follow_ups': return <LeadsCard {...leads} title={me ? 'Your follow-ups' : card.label} read={due} none="No follow-up is due." onOpenAll={() => onOpen({ to: 'leads', view: 'follow_up_due', ...(me && { filters: { owner_user_id: ['me'] } }) })} />;
                            case 'latest_chats': return <LatestChats {...chats} title={card.label} source={source} round={work} onOpenAll={() => onOpen({ to: 'inbox' })} />;
                            case 'latest_leads': return <LatestLeads {...leads} title={card.label} source={source} round={work} onOpenAll={() => onOpen({ to: 'leads', view: 'all' })} />;
                        }
                    }}
                </CardGrid>}
            {without > 0 && !editing && <p className="m-0 text-xs text-[var(--text-secondary)]">{hide && `${without} ${without === 1 ? 'card is' : 'cards are'} hidden, because your server does not count ${without === 1 ? 'it' : 'them'} yet. `}<Button variant="link" size="sm" className="!h-auto !p-0 !text-xs" onClick={() => setShowMissing(hide)}>{hide ? 'Show them' : 'Hide the cards without numbers'}</Button></p>}
            {editing && <p className="m-0 text-xs text-[var(--text-secondary)]">Your cards are kept on this computer. They change nothing for the rest of your team.</p>}
        </div></div>
        {block && <EditCard {...block} reader={readerOf(block.block)} days={days} forms={forms.forms} onClose={() => setBlock(null)} onSave={next => {
            if (block.isNew) add(blockCard(next)); else setCards(layout.cards.map(card => (card.id === next.id ? blockCard(next) : card)));
            setBlock(null);
        }} />}
    </>;
}

/** Its own part, so the pages for the filter are read only when a card is changed */
function EditCard({ forms, ...props }: { block: Block; isNew: boolean; reader: Reader; days: { from: string; to: string }; forms: ReturnType<typeof useForms>['forms']; onSave(block: Block): void; onClose(): void }) {
    return <BlockEditor {...props} filters={{}} choices={useFilterChoices(props.reader, props.days, forms)} />;
}

function LatestChats({ source, round, ...props }: { source: WidgetSource; round: number } & Omit<Parameters<typeof ChatsCard>[0], 'read' | 'none'>) {
    // Every chat list begins with the pinned ones, however old. They are few, so some more rows are read and the newest are shown.
    const read = useFirst(signal => source.chats({ view: 'all', filters: [], search: '', sort: { field: 'last_activity_at', dir: 'desc' }, cursor: null, limit: ROWS + 25 }, signal)
        .then(answer => ({ ...answer, rows: [...answer.rows].sort((a, b) => b.last_activity_at - a.last_activity_at).slice(0, ROWS) })), round);
    return <ChatsCard {...props} read={read} none="No chats yet." />;
}
function LatestLeads({ source, round, ...props }: { source: WidgetSource; round: number } & Omit<Parameters<typeof LeadsCard>[0], 'read' | 'none'>) {
    const read = useFirst(signal => source.leads({ view: 'all', filters: [], search: '', sort: { field: 'created_at', dir: 'desc' }, cursor: null, limit: ROWS }, signal), round);
    return <LeadsCard {...props} read={read} none="No leads yet." latest />;
}
