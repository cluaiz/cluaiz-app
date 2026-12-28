import { useMemo, useState, type RefObject } from 'react';
import { FolderInput, Plus, Power, PowerOff, Trash2, Workflow, X } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Dropdown } from '@cluaiz/ui/select';
import type { FlowSummary, Home } from '../../../api/engine/automation';
import { TRIGGER_KINDS } from '../model/kinds';
import { flowId, homeOfFlow } from '../useFlows';
import type { Place } from '../places/places';
import type { Filters } from '../automationRoute';
import { FiltersInUse, NothingFound, SearchBox, type UsedFilter } from '../listParts';
import { WorkflowRow, type WorkflowActions } from '../home/WorkflowRow';
import { matchesStatus, sortFlows, type SortBy, type StatusFilter } from '../home/homeText';
import { FlowGroupView, FlowRows } from './FlowList';
import { EmptyPlaces } from './EmptyPlaces';
import { EMPTY_KEY, groupFlows, keepOpen, openAtFirst, placesWithout, readOpen, type FlowGroup } from './flowGroups';

const STATUS = [{ value: 'all', label: 'All statuses' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }, { value: 'problems', label: 'Needs attention' }];
/** `place` is the list by place and folder; the others are one list of all */
const SORT = [{ value: 'place', label: 'By place and folder' }, { value: 'updated', label: 'Recently updated' }, { value: 'last_run', label: 'Last run' }, { value: 'name', label: 'Name' }];
const NO_FOLDER = '-';

/**
 * Every workflow by where it lives: Personal and each project, their folders (`meta.folder` of each file) under them. A search
 * or another sort gives one list, with the place and folder on each row. Status and trigger filters, bulk actions on selected rows.
 */
export function WorkflowsPage({ flows, folders, unread, openHomes, chats, actions, nameOf, all, places, readHomes, filters, onFilter, onNew, onBulk, onChats }: {
    flows: FlowSummary[]; folders: Record<string, string>; /** Automations whose folder is not read yet */ unread: ReadonlySet<string>;
    /** Told which places are open, so that their folders are read first */ openHomes: RefObject<ReadonlySet<Home>>;
    /** How many chats the steps of an automation keep, by `flowId` */ chats: ReadonlyMap<string, number>; onChats: (flow: FlowSummary) => void;
    actions: WorkflowActions;  /** `home`: the project the new one is for */ onNew: (home?: Home) => void;
    /** Every place, and those whose automations are read */ places: Place[]; readHomes: ReadonlySet<Home>;
    nameOf: (home: Home) => string; /** The list holds every place */ all: boolean;
    filters: Filters; onFilter: (change: Filters) => void;
    onBulk: (kind: 'on' | 'off' | 'remove', flows: FlowSummary[]) => void;
}) {
    // `-` is "No folder"; without the parameter every folder is shown
    const folder = filters.folder === undefined ? null : filters.folder === NO_FOLDER ? '' : filters.folder;
    const status = (STATUS.some(item => item.value === filters.status) ? filters.status : 'all') as StatusFilter;
    const sortBy = SORT.some(item => item.value === filters.sort) ? filters.sort! : 'place';
    const triggerKind = filters.trigger ?? 'all', query = filters.q ?? '';
    const grouped = sortBy === 'place' && !query.trim();
    const [picked, setPicked] = useState<Set<string>>(new Set());
    const [opened, setOpened] = useState(readOpen);

    const triggerOptions = useMemo(() => [{ value: 'all', label: 'All triggers' },
        ...[...new Set(flows.flatMap(flow => (flow.triggers ?? []).map(item => item.kind)))].map(kind => ({ value: kind, label: kind === 'tool' ? 'Used in chat' : TRIGGER_KINDS[kind]?.label ?? kind }))], [flows]);
    const shown = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const inFolder = (flow: FlowSummary) => {
            const at = folders[flowId(flow)] ?? '';
            return folder === null || (folder === '' ? !at : at === folder || at.startsWith(`${folder}/`));
        };
        return sortFlows(flows.filter(flow => inFolder(flow) && matchesStatus(flow, status)
            && (triggerKind === 'all' || (flow.triggers ?? []).some(item => item.kind === triggerKind))
            && (!needle || `${flow.name} ${flow.description ?? ''} ${(flow.tags ?? []).join(' ')} ${folders[flowId(flow)] ?? ''} ${all ? nameOf(homeOfFlow(flow, null)) : ''}`.toLowerCase().includes(needle))), sortBy === 'place' ? 'name' : sortBy as SortBy);
    }, [flows, folders, folder, status, triggerKind, query, sortBy, all, nameOf]);
    const groups = useMemo(() => grouped ? groupFlows(shown, folders, nameOf) : [], [grouped, shown, folders, nameOf]);
    const isOpen = (group: FlowGroup) => opened[group.key] ?? openAtFirst(group, shown.length);
    openHomes.current = new Set(all ? groups.filter(isOpen).map(group => group.home) : groups.map(group => group.home));
    const open = ({ key }: { key: string }, on: boolean) => { const next = { ...opened, [key]: on }; setOpened(next); keepOpen(next); };
    const readingIn = (home: Home) => flows.filter(flow => homeOfFlow(flow, null) === home && unread.has(flowId(flow))).length;
    const pick = onFilter;
    const used: UsedFilter[] = [
        ...(query ? [{ label: `Search: ${query}`, onRemove: () => pick({ q: undefined }) }] : []),
        ...(status !== 'all' ? [{ label: STATUS.find(item => item.value === status)!.label, onRemove: () => pick({ status: undefined }) }] : []),
        ...(triggerKind !== 'all' ? [{ label: triggerOptions.find(item => item.value === triggerKind)?.label ?? triggerKind, onRemove: () => pick({ trigger: undefined }) }] : []),
        ...(folder !== null ? [{ label: folder ? `Folder: ${folder}` : 'No folder', onRemove: () => pick({ folder: undefined }) }] : []),
    ];
    // With another filter in use the list answers only that question
    const empty = all && used.length === (query ? 1 : 0) ? placesWithout(flows, places, readHomes, query) : [];
    const emptyOpen = opened[EMPTY_KEY] ?? (Boolean(query.trim()) || !flows.length);
    const clear = () => pick({ q: undefined, status: undefined, trigger: undefined, folder: undefined });
    const selected = flows.filter(flow => picked.has(flowId(flow)));
    const toggle = (key: string, on: boolean) => setPicked(old => { const next = new Set(old); if (on) next.add(key); else next.delete(key); return next; });
    const bulk = (kind: 'on' | 'off' | 'remove') => { onBulk(kind, selected); setPicked(new Set()); };

    const row = (flow: FlowSummary) => <WorkflowRow key={flowId(flow)} flow={flow} flowId={flowId(flow)} chats={chats.get(flowId(flow)) ?? 0} onChats={onChats}
        where={grouped ? undefined : { place: all ? nameOf(homeOfFlow(flow, null)) : undefined, folder: folders[flowId(flow)] ?? '' }}
        picking={picked.size > 0} selected={picked.has(flowId(flow))} onSelect={on => toggle(flowId(flow), on)} {...actions} />;
    // One place needs no heading of its own: its folders are the list
    const only = !all && groups.length === 1 ? groups[0] : undefined;

    return <div className="min-w-0 space-y-md">
            <div className="flex flex-wrap items-center gap-sm">
                <SearchBox value={query} onChange={q => pick({ q: q || undefined })} placeholder="Search automations" />
                <span className="ml-auto max-sm:hidden" />
                <Dropdown size="sm" className="w-40 max-sm:grow max-sm:basis-[45%]" aria-label="Status" options={STATUS} value={status} onChange={value => pick({ status: value === 'all' ? undefined : value })} />
                <Dropdown size="sm" className="w-40 max-sm:grow max-sm:basis-[45%]" aria-label="Trigger" options={triggerOptions} value={triggerKind} onChange={value => pick({ trigger: value === 'all' ? undefined : value })} />
                <Dropdown size="sm" className="w-44 max-sm:grow max-sm:basis-[45%]" aria-label="Sort by" options={SORT} value={sortBy} onChange={value => onFilter({ sort: value === 'place' ? undefined : value })} />
            </div>
            <FiltersInUse filters={used} onClear={clear} />

            {selected.length > 0 && <div className="flex flex-wrap items-center gap-sm rounded-[var(--radius-md)] border border-[var(--accent-color)]/40 bg-[var(--accent-color)]/5 px-md py-sm text-base">
                <span className="font-medium text-[var(--text-primary)]">{selected.length} selected</span>
                {shown.some(flow => !picked.has(flowId(flow))) && <Button size="sm" variant="ghost" onClick={() => setPicked(new Set(shown.map(flowId)))}>Select all {shown.length}</Button>}
                <span className="mx-xs h-4 w-px bg-[var(--border-color)]" />
                <Button size="sm" variant="ghost" onClick={() => actions.onMove(selected)}><FolderInput className="mr-xs h-4 w-4" /> Move to folder</Button>
                <Button size="sm" variant="ghost" onClick={() => bulk('on')}><Power className="mr-xs h-4 w-4" /> Turn on</Button>
                <Button size="sm" variant="ghost" onClick={() => bulk('off')}><PowerOff className="mr-xs h-4 w-4" /> Turn off</Button>
                <Button size="sm" variant="ghost" className="text-[var(--status-error)]" onClick={() => bulk('remove')}><Trash2 className="mr-xs h-4 w-4" /> Remove</Button>
                <Button size="icon" variant="ghost" className="ml-auto" aria-label="Clear selection" onClick={() => setPicked(new Set())}><X className="h-4 w-4" /></Button>
            </div>}

            <section aria-label="Automations" className="@container rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-xs">
                {shown.length === 0
                    ? flows.length ? empty.length === 0 && <NothingFound what="automations" filters={used} onClear={clear} />
                        : <EmptyState icon={<Workflow />} title="No automations here yet" description="An automation does its steps by itself: on a schedule, when something happens, or when you press Run."
                            action={<Button size="sm" onClick={() => onNew()}><Plus className="h-4 w-4" />New automation</Button>} />
                    : !grouped ? <FlowRows key={`${query} ${status} ${triggerKind} ${sortBy}`} flows={shown} row={row} />
                    : only ? <>
                        {readingIn(only.home) > 0 && <p role="status" className="px-sm py-xs text-xs text-[var(--text-muted)]">Reading folders: {readingIn(only.home)} left</p>}
                        {only.folders.map(item => <FlowGroupView top key={item.key} group={item} isOpen={isOpen} onOpen={open} row={row} readingIn={readingIn} />)}
                        <FlowRows flows={only.flows} row={row} />
                    </> : groups.map(group => <FlowGroupView key={group.key} group={group} isOpen={isOpen} onOpen={open} row={row} readingIn={readingIn} />)}
                <EmptyPlaces places={empty} open={emptyOpen} onOpen={on => open({ key: EMPTY_KEY }, on)} onNew={onNew} />
            </section>
    </div>;
}
