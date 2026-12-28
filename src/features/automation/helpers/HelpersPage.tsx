import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { FactList } from '@cluaiz/ui/display';
import { EmptyState, PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Bot, MessageSquare, Pencil, Plus, Trash2 } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { DataTable, type DataColumn } from '@cluaiz/ui/table';
import { errorMessage } from '../../../api/client/errors';
import { helperAgentsApi, type HelperAgent } from '../../../api/engine/agents/agents.api';
import type { Home } from '../../../api/engine/automation';
import type { Filters } from '../automationRoute';
import { FiltersInUse, LoadProblem, NARROW, NothingFound, SearchBox, TABLE, WIDE, useWidth, type UsedFilter } from '../listParts';
import { PlaceLabel } from '../places/PlaceChooser';
import type { Scope } from '../places/places';
import { SidePane } from '../runs/SidePane';
import { shortWhen, when } from '../RunStatusBadge';
import { chatTitle, filterHelpers, type Helper } from './helpers';

export interface HelpersPageProps {
    helpers: Helper[] | null; /** Sessions the Engine has more than it sends at once */ left: number; error: string; onAgain: () => void;
    scope: Scope; nameOf: (home: Home) => string; filters: Filters; onFilter: (change: Filters) => void;
    onNew: () => void; onEdit: (helper: Helper, agent: HelperAgent) => void; onOpenChat: (chatId: string) => void;
    /** Counts up when a helper was changed, so that its details are read again */
    changed: number;
}

/** Helper agents: each belongs to one chat, which gives it tasks. The list is one call; the details of one are read when it is opened. */
export function HelpersPage({ helpers, left, error, onAgain, scope, nameOf, filters, onFilter, onNew, onEdit, onOpenChat, changed }: HelpersPageProps) {
    const box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < NARROW, { all, home } = scope;
    const here = useMemo(() => filterHelpers(helpers ?? [], {}, { all, home }, nameOf), [helpers, all, home, nameOf]);
    const shown = useMemo(() => filterHelpers(here, filters, { all: true, home: null }, nameOf), [here, filters, nameOf]);
    const clear = () => onFilter({ q: undefined }), used: UsedFilter[] = filters.q ? [{ label: `Search: ${filters.q}`, onRemove: clear }] : [];
    const open = helpers?.find(helper => helper.id === filters.run);
    const columns = useMemo<DataColumn<Helper>[]>(() => {
        const name = (helper: Helper) => <span className="truncate font-medium text-[var(--text-primary)]" title={helper.name}>{helper.name}{helper.inside && <span className="font-normal text-[var(--text-muted)]"> inside {helper.inside}</span>}</span>;
        const chat = (helper: Helper) => <span className={`truncate ${helper.chat ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)]'}`} title={chatTitle(helper.chat)}>{chatTitle(helper.chat)}</span>;
        const place = (helper: Helper) => helper.home === undefined ? <span /> : <PlaceLabel name={nameOf(helper.home)} personal={helper.home === null} />;
        const time = (helper: Helper) => <span className="shrink-0 truncate tabular-nums text-[var(--text-secondary)]" title={when(helper.updated)}>{helper.updated ? shortWhen(helper.updated) : ''}</span>;
        if (narrow) return [{ id: 'helper', label: 'Helper agent', width: 300, render: helper => <span className="flex min-w-0 flex-col gap-xs">
            <span className="flex min-w-0 items-center gap-sm"><span className="flex min-w-0 flex-1">{name(helper)}</span>{time(helper)}</span>
            <span className="flex min-w-0 items-center gap-xs text-sm"><MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{chat(helper)}</span></span> }];
        return [
            { id: 'name', label: 'Helper agent', width: 240, render: name },
            { id: 'chat', label: 'Belongs to the chat', width: 320, render: chat },
            ...(all ? [{ id: 'place', label: 'Place', width: 180, render: place }] : []),
            { id: 'updated', label: 'Last change', width: 150, render: time },
        ];
    }, [narrow, all, nameOf]);

    return <div ref={box} className="flex min-h-0 min-w-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="shrink-0 space-y-sm border-b border-[var(--border-color)] px-md py-sm">
                <p className="max-w-3xl text-sm text-[var(--text-secondary)]">A helper agent belongs to one chat. That chat can give it a task, for example “ask the reviewer to read this text”. It works in a conversation of its own and gives the answer back.</p>
                {here.length > 0 && <div className="flex"><SearchBox value={filters.q ?? ''} onChange={q => onFilter({ q: q || undefined })} placeholder="Search helper or chat" /></div>}
                <FiltersInUse filters={used} onClear={clear} />
                {error && helpers && <LoadProblem small text={`The newest helper agents could not be read: ${error}`} onAgain={onAgain} />}
            </div>
            <DataTable<Helper> aria-label="Helper agents" className={TABLE} columns={columns} layout={narrow ? 'list' : 'table'} rowCount={shown.length} getRow={at => shown[at]} rowKey={helper => helper.id} activeKey={filters.run}
                listKey={`${all} ${home} ${filters.q}`} onRowOpen={helper => onFilter({ run: helper.id })} loading={!helpers && !error} error={error && !helpers && <LoadProblem text={error} onAgain={onAgain} />}
                empty={used.length && here.length ? <NothingFound what="helper agents" filters={used} onClear={clear} />
                    : <EmptyState icon={<Bot />} title={all ? 'No helper agents yet' : `No helper agents in ${nameOf(home)} yet`} description="Make one for a chat that needs a second pair of eyes, such as a reviewer or a researcher."
                        action={<Button size="sm" onClick={onNew}><Plus className="h-4 w-4" />New helper agent</Button>} />} />
            {shown.length > 0 && <div role="status" className="flex min-h-10 shrink-0 items-center border-t border-[var(--border-color)] px-md text-sm tabular-nums text-[var(--text-muted)]">
                {shown.length === here.length ? `${here.length.toLocaleString()} helper ${here.length === 1 ? 'agent' : 'agents'}` : `${shown.length.toLocaleString()} of ${here.length.toLocaleString()} helper agents`}{left > 0 && `. ${left.toLocaleString()} older chats and helpers are not in this list.`}</div>}
        </div>
        {filters.run && helpers && <SidePane wide={width >= WIDE} title={open?.name ?? 'Helper agent'} onClose={() => onFilter({ run: undefined })}>
            {open ? <HelperDetail key={`${open.id} ${changed}`} helper={open} placeText={open.home === undefined ? 'Unknown' : nameOf(open.home)} onEdit={agent => onEdit(open, agent)} onOpenChat={onOpenChat}
                onRemoved={() => { onFilter({ run: undefined }); onAgain(); }} /> : <EmptyState icon={<Bot />} title="This helper agent is not there any more" />}
        </SidePane>}
    </div>;
}

const toolsText = (tools: HelperAgent['tools']) => tools === 'none' ? 'None' : Array.isArray(tools) ? `Named in its file: ${tools.join(', ')}` : 'All tools';

function HelperDetail({ helper, placeText, onEdit, onOpenChat, onRemoved }: { helper: Helper; placeText: string; onEdit: (agent: HelperAgent) => void; onOpenChat: (chatId: string) => void; onRemoved: () => void }) {
    const [agent, setAgent] = useState<HelperAgent | null>(null), [error, setError] = useState(''), [round, setRound] = useState(0), [removing, setRemoving] = useState(false), [busy, setBusy] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        setError('');
        helperAgentsApi.get(helper.chatId, helper.path, controller.signal).then(setAgent).catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, [helper.chatId, helper.path, round]);
    const remove = async () => {
        setRemoving(false); setBusy(true);
        try { await helperAgentsApi.remove(helper.chatId, helper.path); toast.success(`${helper.name} was removed`); onRemoved(); } catch (reason) { toast.error(errorMessage(reason)); setBusy(false); }
    };
    const job = agent?.role === 'job';
    return <div className="custom-scrollbar h-full space-y-lg overflow-y-auto p-md">
        {error ? <LoadProblem small text={error} onAgain={() => setRound(round + 1)} /> : !agent ? <PageSkeleton variant="workspace" label="Reading the helper agent" /> : <>
            {job ? <p className="text-sm text-[var(--text-secondary)]">The chat made it for one task in the background.</p> : agent.description && <p className="text-base text-[var(--text-primary)] [overflow-wrap:anywhere]">{agent.description}</p>}
            <div><FactList items={[{ label: 'Chat', value: chatTitle(helper.chat) }, { label: 'Place', value: placeText }, ...(helper.inside ? [{ label: 'Inside', value: helper.inside }] : []),
                { label: 'Model', value: agent.model || 'The model of the chat' }, { label: 'Tools', value: toolsText(agent.tools) }, ...(helper.updated ? [{ label: 'Last change', value: when(helper.updated) }] : [])]} /></div>
        </>}
        <div className="flex flex-wrap gap-sm">
            {helper.chat && <Button size="sm" onClick={() => onOpenChat(helper.chatId)}><MessageSquare className="h-3.5 w-3.5" />Open the chat</Button>}
            {agent && !job && <Button size="sm" variant="outline" disabled={busy} onClick={() => onEdit(agent)}><Pencil className="h-3.5 w-3.5" />Change</Button>}
            {agent && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRemoving(true)}><Trash2 className="h-3.5 w-3.5" />Remove</Button>}
        </div>
        {agent?.instructions && <section aria-label="How it works" className="space-y-xs"><h3 className="text-sm font-semibold text-[var(--text-primary)]">How it works</h3>
            <p className="whitespace-pre-wrap text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">{agent.instructions}</p></section>}
        <Dialog open={removing} size="sm" tone="danger" title={`Remove ${helper.name}?`} description="Its own conversation and any helpers inside it are deleted too. The chat stays." onClose={() => setRemoving(false)}
            actions={[{ label: 'Cancel', onClick: () => setRemoving(false) }, { label: 'Remove', danger: true, onClick: () => void remove() }]} />
    </div>;
}
