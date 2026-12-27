import { useMemo, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { EmptyState, PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { FolderOpen, KeyRound, Plus, Trash2 } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import type { FlowSummary } from '../../../api/engine/automation';
import { errorMessage } from '../../../api/client/errors';
import { inProject } from '../../../api/engine/projects/inProject';
import { removeConnection, type HttpConnection } from '../../../api/engine/tools/connections';
import type { Filters } from '../automationRoute';
import { LoadProblem, NothingFound, SearchBox } from '../listParts';
import { ConnectionDialog, useConnections } from '../nodes/http/Connections';
import type { Place } from '../places/places';
import { homeOfFlow } from '../useFlows';
import { useConnectionUse } from './useConnectionUse';

const NONE: FlowSummary[] = [];
/** Projects shown as buttons; the place chooser of the page bar has all of them, with a search */
const PROJECTS = 8;

/** The keys an HTTP request step can use, one project at a time: the Engine keeps them per project and gives back only their names */
export function ConnectionsPage({ home, places, flows, filters, onFilter, onPlace, onOpen, adding, onAdding }: {
    home: string | null; places: Place[]; flows: FlowSummary[] | null; filters: Filters; onFilter: (change: Filters) => void;
    onPlace: (home: string) => void; onOpen: (flow: FlowSummary) => void;
    /** The New connection dialog, opened by the button of the page bar */
    adding: boolean; onAdding: (open: boolean) => void;
}) {
    const { state, reload, setList } = useConnections();
    const [removing, setRemoving] = useState<HttpConnection | null>(null);
    const own = useMemo(() => flows?.filter(flow => homeOfFlow(flow, home) === home) ?? NONE, [flows, home]);
    const use = useConnectionUse(own, Boolean(home && state?.list.length));
    const projects = places.filter(place => place.home !== null), query = filters.q ?? '', clear = () => onFilter({ q: undefined });

    if (home === null) return <EmptyState icon={<KeyRound />} title="Choose a project" description="A connection is a saved key for another service, such as your shop or help desk. It belongs to one project, so Personal automations cannot use one."
        action={projects.length ? <div className="flex max-w-2xl flex-wrap justify-center gap-sm">{projects.slice(0, PROJECTS).map(place => <Button key={place.home} size="sm" variant="outline" onClick={() => onPlace(place.home!)}><FolderOpen className="h-4 w-4" /><span className="max-w-48 truncate">{place.name}</span></Button>)}
            {projects.length > PROJECTS && <span className="self-center text-sm text-[var(--text-muted)]">and {projects.length - PROJECTS} more in the list above</span>}</div> : <span className="text-sm text-[var(--text-secondary)]">You have no project yet. Make one in Work first.</span>} />;
    if (!state) return <PageSkeleton variant="workspace" label="Reading the connections" />;
    if (state.error) return <LoadProblem text={state.error} onAgain={() => void reload()} />;
    if (!state.project) return <LoadProblem text="This project is not in the Engine any more." onAgain={() => void reload()} />;
    const project = state.project, shown = state.list.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase()));
    const remove = async (item: HttpConnection) => {
        setRemoving(null);
        try { setList(await inProject(project.id, () => removeConnection(item.ref))); toast.success(`${item.name} was removed`); } catch (reason) { void reload(); toast.error(errorMessage(reason)); }
    };
    const users = removing ? use.usedBy(removing.ref) : NONE;
    return <div className="space-y-md">
        <p className="max-w-3xl text-base text-[var(--text-secondary)]">Saved keys for other services. An HTTP request step picks one by its name, and the Engine adds the key to requests for the address you allowed.
            Only the names are shown here: the address, the allowed methods and the key stay in the Engine.</p>
        {state.list.length > 0 && <SearchBox value={query} onChange={q => onFilter({ q: q || undefined })} placeholder="Search connections" />}
        {!state.list.length ? <EmptyState icon={<KeyRound />} title={`No connections in ${project.name} yet`} description="Save a key once, then every HTTP request step of this project can use it by name."
            action={<Button size="sm" onClick={() => onAdding(true)}><Plus className="h-4 w-4" />New connection</Button>} />
            : !shown.length ? <NothingFound what="connections" filters={[{ label: `Search: ${query}`, onRemove: clear }]} onClear={clear} />
            : <ul aria-label="Connections" className="divide-y divide-[var(--border-color)] rounded-[var(--radius-lg)] border border-[var(--border-color)]">
                {shown.map(item => { const by = use.usedBy(item.ref); return <li key={item.ref} className="flex items-start gap-md px-md py-md">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                    <div className="min-w-0 flex-1 space-y-xs">
                        <p className="flex min-w-0 items-center gap-sm"><span className="truncate text-base font-medium text-[var(--text-primary)]">{item.name}</span>{!item.set && <Badge size="sm" tone="warning">Key is missing</Badge>}</p>
                        <div className="flex flex-wrap items-center gap-xs text-sm text-[var(--text-muted)]">
                            {use.left > 0 ? <span>Looking for automations that use it…</span> : by.length === 0 ? <span>Used by no automation{use.failed ? `, but ${use.failed} could not be read` : ''}</span>
                                : <><span>Used by {by.length} {by.length === 1 ? 'automation' : 'automations'}:</span>{by.slice(0, 5).map(flow => <Button key={flow.name} size="sm" variant="ghost" onClick={() => onOpen(flow)}><span className="max-w-48 truncate">{flow.name}</span></Button>)}{by.length > 5 && <span>and {by.length - 5} more</span>}</>}
                        </div>
                    </div>
                    <IconButton size="sm" aria-label={`Remove ${item.name}`} title="Remove" onClick={() => setRemoving(item)}><Trash2 size={16} /></IconButton>
                </li>; })}
            </ul>}
        {adding && <ConnectionDialog project={project} onClose={() => onAdding(false)} onSaved={(_ref, list) => { setList(list); onAdding(false); }} />}
        <Dialog open={removing !== null} size="sm" tone="danger" title={`Remove ${removing?.name}?`} onClose={() => setRemoving(null)}
            description={users.length ? `${users.length} ${users.length === 1 ? 'automation uses' : 'automations use'} it and will fail at that step: ${users.slice(0, 5).map(flow => flow.name).join(', ')}${users.length > 5 ? ' and more' : ''}.` : 'The key is deleted from the Engine.'}
            actions={[{ label: 'Cancel', onClick: () => setRemoving(null) }, { label: 'Remove', danger: true, onClick: () => { if (removing) void remove(removing); } }]} />
    </div>;
}
