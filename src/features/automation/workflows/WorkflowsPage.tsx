import { useMemo, useState } from 'react';
import { FolderInput, Plus, Power, PowerOff, Trash2, Workflow, X } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Checkbox } from '@cluaiz/ui/choice';
import { Dropdown } from '@cluaiz/ui/select';
import type { FlowSummary } from '../../../api/engine/automation';
import { TRIGGER_KINDS } from '../model/kinds';
import { flowId } from '../useFlows';
import type { Filters } from '../automationRoute';
import { FiltersInUse, NothingFound, SearchBox, type UsedFilter } from '../listParts';
import { WorkflowRow, ROW_GRID, type WorkflowActions } from '../home/WorkflowRow';
import { matchesStatus, sortFlows, type SortBy, type StatusFilter } from '../home/homeText';
import { FolderTree, type FolderPick } from '../folders/FolderTree';
import { folderTree, type FolderNode } from '../folders/flowFolders';

const STATUS = [{ value: 'all', label: 'All statuses' }, { value: 'on', label: 'On' }, { value: 'off', label: 'Off' }, { value: 'problems', label: 'Needs attention' }];
const SORT = [{ value: 'updated', label: 'Recently updated' }, { value: 'last_run', label: 'Last run' }, { value: 'name', label: 'Name' }];
const PAGE = 100;
const NO_FOLDER = '-';
const paths = (nodes: FolderNode[]): string[] => nodes.flatMap(node => [node.path, ...paths(node.children)]);

/**
 * Every workflow, organized: a folder tree on the left (folders live in each file's `meta.folder`), search, status,
 * trigger and sort filters, a table that draws 100 rows at a time, and bulk actions on the selected rows.
 */
export function WorkflowsPage({ flows, today, folders, reading, actions, placeOf, filters, onFilter, onNew, onBulk }: {
    flows: FlowSummary[]; /** Runs in the last 24 hours, by `flowId` */ today: Map<string, number>; folders: Record<string, string>; reading: number;
    actions: WorkflowActions; onNew: () => void;
    /** The name of an automation's place, when the list holds several */
    placeOf?: (flow: FlowSummary) => string;
    filters: Filters; onFilter: (change: Filters) => void;
    onBulk: (kind: 'on' | 'off' | 'remove', flows: FlowSummary[]) => void;
}) {
    // `-` is "No folder"; without the parameter every folder is shown
    const folder: FolderPick = filters.folder === undefined ? null : filters.folder === NO_FOLDER ? '' : filters.folder;
    const status = (STATUS.some(item => item.value === filters.status) ? filters.status : 'all') as StatusFilter;
    const sortBy = (SORT.some(item => item.value === filters.sort) ? filters.sort : 'updated') as SortBy;
    const triggerKind = filters.trigger ?? 'all', query = filters.q ?? '';
    const [limit, setLimit] = useState(PAGE);
    const [picked, setPicked] = useState<Set<string>>(new Set());

    const tree = useMemo(() => folderTree(folders), [folders]);
    const folderOptions = useMemo(() => [{ value: '', label: 'All folders' }, { value: NO_FOLDER, label: 'No folder' }, ...paths(tree).map(path => ({ value: path, label: path }))], [tree]);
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
            && (!needle || `${flow.name} ${flow.description ?? ''} ${(flow.tags ?? []).join(' ')} ${folders[flowId(flow)] ?? ''} ${placeOf?.(flow) ?? ''}`.toLowerCase().includes(needle))), sortBy);
    }, [flows, folders, folder, status, triggerKind, query, sortBy, placeOf]);
    const pick = (change: Filters) => { onFilter(change); setLimit(PAGE); };
    const used: UsedFilter[] = [
        ...(query ? [{ label: `Search: ${query}`, onRemove: () => pick({ q: undefined }) }] : []),
        ...(status !== 'all' ? [{ label: STATUS.find(item => item.value === status)!.label, onRemove: () => pick({ status: undefined }) }] : []),
        ...(triggerKind !== 'all' ? [{ label: triggerOptions.find(item => item.value === triggerKind)?.label ?? triggerKind, onRemove: () => pick({ trigger: undefined }) }] : []),
        ...(folder !== null ? [{ label: folder ? `Folder: ${folder}` : 'No folder', onRemove: () => pick({ folder: undefined }) }] : []),
    ];
    const clear = () => pick({ q: undefined, status: undefined, trigger: undefined, folder: undefined });
    const selected = flows.filter(flow => picked.has(flowId(flow)));
    const allShownPicked = shown.length > 0 && shown.every(flow => picked.has(flowId(flow)));
    const toggle = (key: string, on: boolean) => setPicked(old => { const next = new Set(old); if (on) next.add(key); else next.delete(key); return next; });
    const bulk = (kind: 'on' | 'off' | 'remove') => { onBulk(kind, selected); setPicked(new Set()); };

    return <div className="grid min-h-0 gap-5 xl:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="hidden xl:sticky xl:top-0 xl:block xl:self-start">
            <FolderTree tree={tree} total={flows.length} unfiled={flows.filter(flow => !folders[flowId(flow)]).length} value={folder} reading={reading}
                onPick={to => pick({ folder: to === null ? undefined : to || NO_FOLDER })} />
        </aside>

        <div className="min-w-0 space-y-md">
            <div className="flex flex-wrap items-center gap-sm">
                <SearchBox value={query} onChange={q => pick({ q: q || undefined })} placeholder="Search automations" />
                <span className="ml-auto max-sm:hidden" />
                {/* On a small screen the folders are a choice like the others, not a tree above the list */}
                <Dropdown size="sm" className="w-40 max-sm:grow max-sm:basis-[45%] xl:hidden" aria-label="Folder" options={folderOptions} value={filters.folder ?? ''} onChange={value => pick({ folder: value || undefined })} />
                <Dropdown size="sm" className="w-40 max-sm:grow max-sm:basis-[45%]" aria-label="Status" options={STATUS} value={status} onChange={value => pick({ status: value === 'all' ? undefined : value })} />
                <Dropdown size="sm" className="w-40 max-sm:grow max-sm:basis-[45%]" aria-label="Trigger" options={triggerOptions} value={triggerKind} onChange={value => pick({ trigger: value === 'all' ? undefined : value })} />
                <Dropdown size="sm" className="w-44 max-sm:grow max-sm:basis-[45%]" aria-label="Sort by" options={SORT} value={sortBy} onChange={value => onFilter({ sort: value === 'updated' ? undefined : value })} />
            </div>
            <FiltersInUse filters={used} onClear={clear} />

            {selected.length > 0 && <div className="flex flex-wrap items-center gap-sm rounded-[var(--radius-md)] border border-[var(--accent-color)]/40 bg-[var(--accent-color)]/5 px-md py-sm text-base">
                <span className="font-medium text-[var(--text-primary)]">{selected.length} selected</span>
                <span className="mx-xs h-4 w-px bg-[var(--border-color)]" />
                <Button size="sm" variant="ghost" onClick={() => actions.onMove(selected)}><FolderInput className="mr-xs h-4 w-4" /> Move to folder</Button>
                <Button size="sm" variant="ghost" onClick={() => bulk('on')}><Power className="mr-xs h-4 w-4" /> Turn on</Button>
                <Button size="sm" variant="ghost" onClick={() => bulk('off')}><PowerOff className="mr-xs h-4 w-4" /> Turn off</Button>
                <Button size="sm" variant="ghost" className="text-[var(--status-error)]" onClick={() => bulk('remove')}><Trash2 className="mr-xs h-4 w-4" /> Remove</Button>
                <Button size="icon" variant="ghost" className="ml-auto" aria-label="Clear selection" onClick={() => setPicked(new Set())}><X className="h-4 w-4" /></Button>
            </div>}

            <section className="@container rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)]">
                <div className={`${ROW_GRID} border-b border-[var(--border-color)] px-lg py-2.5 text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]`}>
                    <Checkbox checked={allShownPicked} aria-label="Select all shown"
                        onChange={event => setPicked(event.target.checked ? new Set(shown.slice(0, limit).map(flowId)) : new Set())} />
                    <span>Automation · {shown.length}</span><span className="hidden @[700px]:block">Trigger</span><span className="hidden @[700px]:block">Last run</span><span className="hidden @[700px]:block">Runs 24h</span><span className="text-right">Status</span>
                </div>
                {shown.length === 0
                    ? flows.length ? <NothingFound what="automations" filters={used} onClear={clear} />
                        : <EmptyState icon={<Workflow />} title="No automations here yet" description="An automation does its steps by itself: on a schedule, when something happens, or when you press Run."
                            action={<Button size="sm" onClick={onNew}><Plus className="h-4 w-4" />New automation</Button>} />
                    : shown.slice(0, limit).map(flow => <WorkflowRow key={flowId(flow)} flow={flow} flowId={flowId(flow)} place={placeOf?.(flow)} folder={folder === null ? folders[flowId(flow)] ?? '' : ''}
                        today={today.get(flowId(flow)) ?? 0} selected={picked.has(flowId(flow))} onSelect={on => toggle(flowId(flow), on)} {...actions} />)}
                {shown.length > limit && <div className="border-t border-[var(--border-color)]/60 p-md text-center">
                    <Button size="sm" variant="ghost" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, shown.length - limit)} more of {shown.length - limit}</Button>
                </div>}
            </section>
        </div>
    </div>;
}
