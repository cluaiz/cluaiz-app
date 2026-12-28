import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bot, History, KeyRound, LayoutDashboard, Plus, RefreshCw, ShieldCheck, Users, Workflow } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { Button, IconButton } from '@cluaiz/ui/button';
import { PageBar, SidebarNav, type SidebarSection } from '@cluaiz/ui/layout';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { useAgentsHome } from '../../store/workspace/useAgentsHome';
import { EngineOfflineGuard } from '../settings/EngineOfflineGuard';
import { flowsApi, type FlowRun, type FlowSummary, type Home } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { FlowStudio } from './studio/FlowStudio';
import { AutomationHome } from './home/AutomationHome';
import { isAgent } from './home/WorkflowRow';
import { WorkflowsPage } from './workflows/WorkflowsPage';
import { AgentsPage } from './agents/AgentsPage';
import { NewAgentDialog } from './agents/NewAgentDialog';
import { ApprovalsPage } from './approvals/ApprovalsPage';
import { ApprovalCard } from './approvals/ApprovalCard';
import { askOf, asksIn, waitingWithout, type Ask } from './approvals/asks';
import { ofRun, useAutomationApprovals } from './approvals/RunApprovals';
import { ConnectionsPage } from './connections/ConnectionsPage';
import { LoadProblem } from './listParts';
import { RunsPage } from './runs/RunsPage';
import { useLiveRuns } from './runs/useLiveRuns';
import { engineAsk } from './runs/runFilters';
import { HelpersPage } from './helpers/HelpersPage';
import { HelperDialog } from './helpers/HelperDialog';
import type { Helper } from './helpers/helpers';
import { useHelpers } from './helpers/useHelpers';
import { useChatStore } from '../../store/chat/useChatStore';
import type { ChatSession } from '../../store/chat/types';
import { openChat } from '../chat/origins/openChat';
import { SidebarMenuChat } from '../../components/layout/SidebarMenuChat';
import type { HelperAgent } from '../../api/engine/agents/agents.api';
import { MoveDialog } from './folders/MoveDialog';
import { moveToFolder, useFlowFolders } from './folders/flowFolders';
import { PermissionsText } from './PermissionsText';
import { flowId, flowKey, homeOfFlow, moving as isMoving, useFlows, type RunsAsk } from './useFlows';
import { readPlace, writePlace, type Filters, type Section } from './automationRoute';
import { inAgents } from './projects/useAgentsProjects';
import { NewDialog, type NewWay } from './places/NewDialog';
import { PlaceChooser } from './places/PlaceChooser';
import { idIn, placeOfRun, type Scope } from './places/places';
import { usePlaces } from './places/usePlaces';
import { AgentsSidebarChat } from './chat/AgentsChat';
import { useKeptChats } from './chat/keptChats';
import { showSidebar } from '../chat/origins/sideChat';
import { agentsChat, agentsChats, homeOfSession, leaveEditor, setAgentsSide, useAgentsSide } from './chat/agentsChats';
import type { AgentsHome } from './chat/useSlashItems';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { WORK_URL_EVENT } from '../../core/router';

/** `undefined`: the sections; `null`: a new workflow; a flow: that flow's file */
type Editing = FlowSummary | null | undefined;

const Pane = ({ children }: { children: React.ReactNode }) =>
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-[var(--bg-primary)] font-sans"><EngineOfflineGuard>{children}</EngineOfflineGuard></div>;

const TITLES: Record<Section, { title: string; text: string }> = {
    home: { title: 'Overview', text: 'What needs you, and how your automations are doing' },
    workflows: { title: 'Automations', text: 'Steps that run by themselves' },
    agents: { title: 'Used in chat', text: 'Automations your chats can start' },
    helpers: { title: 'Helper agents', text: 'Agents that belong to one chat' },
    runs: { title: 'Runs', text: 'Every time an automation ran' },
    approvals: { title: 'Approvals', text: 'What waits for your yes' },
    connections: { title: 'Connections', text: 'Saved keys for other services' },
};
/** Pages that work in one place at a time */
const ONE_PLACE = new Set<Section>(['connections']);
const DAY = 86_400_000;
/** A window that is looked at again reads its lists again, at most this often */
const LOOK_AGAIN_MS = 5_000;
/** Runs of the last day read for the counts: one call of the Engine's largest page */
const DAY_RUNS = 200;

/** Owns the Automation section's navigation and renders it in the App shell's sidebar slots. Agent files (Personal and
 * each project's `.agents/`) are in Work; a link from there opens a project's automations here (`home` in the address). */
export function AutomationWorkspace({ sidebar, flyout }: { sidebar: HTMLDivElement | null; flyout: HTMLDivElement | null }) {
    // The address is the source of the place: a refresh or a copied link opens the same section, place, filters or workflow
    const [section, setSection] = useState<Section>(() => readPlace().section);
    const [filters, setFilters] = useState<Filters>(() => readPlace().filters);
    /** Every place at once; else the one in `useAgentsHome`. An automation opened from the list of all has its own home meanwhile */
    const [all, setAll] = useState(() => readPlace().all);
    const [editing, setEditing] = useState<Editing>(() => readPlace().flow === 'new' ? null : undefined);
    /** A workflow named in the address, opened once the list has it */
    const [pendingFlow, setPendingFlow] = useState<string | null>(() => { const flow = readPlace().flow; return flow && flow !== 'new' ? flow : null; });
    const [removing, setRemoving] = useState<FlowSummary[] | null>(null);
    const [moving, setMoving] = useState<FlowSummary[] | null>(null);
    const [movingBusy, setMovingBusy] = useState(false);
    /** The New connection dialog is open */
    const [adding, setAdding] = useState(false);
    const [asking, setAsking] = useState<{ way: NewWay; /** The project it was asked for */ home?: Home } | null>(null);
    /** The place the chat form or the picked file is for */
    const [newAgent, setNewAgent] = useState<{ home: Home } | null>(null);
    /** The form of a helper agent: a new one, or one to change */
    const [helping, setHelping] = useState<'new' | { helper: Helper; agent: HelperAgent } | null>(null);
    const [helperChanged, setHelperChanged] = useState(0);
    const helperData = useHelpers(section === 'helpers' || helping === 'new');
    const importHome = useRef<Home>(null);
    const editorDirty = useRef(false);
    const savedFlowKey = useRef<string | null>(null);
    const file = useRef<HTMLInputElement>(null);
    /** The next address replaces the one before: a filter is no step for Back */
    const quiet = useRef(true);
    // Every list and call works in the home the address names, or in all places
    const { home, setHome } = useAgentsHome();
    const { projects, places, error: placesError, personalFolder, reload: reloadPlaces } = usePlaces();
    const [now] = useState(() => Date.now());
    const runsAsk = useMemo<RunsAsk>(() => section === 'runs' ? filters.tab === 'activity' ? {} : engineAsk(filters, now)
        // The requests that got no yes are in failed runs
        : section === 'approvals' && filters.tab === 'history' ? { status: ['failed'], since: engineAsk({ time: filters.time }, now).since, page: DAY_RUNS } : { since: new Date(now - DAY).toISOString(), page: DAY_RUNS }, [section, filters, now]);
    const data = useFlows({ all, places, runs: runsAsk });
    const { flows, readHomes, failedPlaces, placesToRead, runs, error, runsError, busy, refresh, refreshFlows, refreshRuns, setEnabled, run, remove, rerunFrom, stop, confirmation, confirm, cancelConfirmation, moreRuns, loadingRuns } = data;
    /** The places open in the list: their folders are read first */
    const openHomes = useRef<ReadonlySet<Home>>(new Set());
    const { folders, unread } = useFlowFolders(flows, section === 'workflows' && editing === undefined, openHomes);
    const chatCounts = useKeptChats();
    const agents = useMemo(() => (flows ?? []).filter(isAgent), [flows]);
    const { live, refreshLive } = useLiveRuns(busy);
    const liveHere = useMemo(() => all ? live : live.filter(record => placeOfRun(record, places ?? [])?.home === home), [live, all, home, places]);
    const approvals = useAutomationApprovals(true);
    const everyAsk = useMemo(() => approvals.items.map(item => askOf(item, live, places ?? [])), [approvals.items, live, places]);
    const asks = asksIn(everyAsk, all, home), stuck = waitingWithout(liveHere, everyAsk);
    const waiting = asks.length + stuck.length;
    const decide = (ask: Ask, approved: boolean) => void approvals.decide(ask.item, approved).then(() => { refreshLive(); void refreshRuns(); });
    /** The address names the home once, when the section opens */
    const [opened, setOpened] = useState(false);
    useEffect(() => { setHome(readPlace().home); setOpened(true); }, [setHome]);
    const nameOf = useCallback((of: Home) => of === null ? 'Personal' : places?.find(place => place.home === of)?.name ?? of, [places]);
    const placeOf = useMemo(() => all ? (flow: FlowSummary) => nameOf(homeOfFlow(flow, null)) : undefined, [all, nameOf]);
    /** The automation a run belongs to, as `flowId` names it */
    const runKey = useCallback((record: FlowRun) => idIn(all ? placeOfRun(record, places ?? [])?.home ?? null : home, record.automation), [all, places, home]);
    const scope = useMemo<Scope>(() => ({ all, home }), [all, home]);
    /** The Work page this was opened from (a project's automations folder), for Back */
    const [from] = useState<string | null>(() => typeof window.history.state?.from === 'string' ? window.history.state.from : null);
    const back = () => {
        if (!from) return;
        setHome(null);
        window.history.pushState({ view: 'notebook' }, '', from);
        useLayoutStore.getState().setActiveView('notebook');
        window.dispatchEvent(new Event(WORK_URL_EVENT));
    };

    useEffect(() => {
        // Matched only in the list of the home in the address: after Back to another home, the earlier home's list
        // is still on screen for a moment, and the automation was reported missing there
        if (!pendingFlow || !flows || !opened || !readHomes.has(home)) return;
        const found = flows.find(flow => flowKey(flow) === pendingFlow && homeOfFlow(flow, home) === home);
        setPendingFlow(null);
        if (found) setEditing(found); else { toast.error(`Automation ${pendingFlow} was not found`); writePlace({ section, home, all, filters, flow: null }, true); }
    }, [pendingFlow, flows, readHomes, home, opened]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (pendingFlow || !opened) return;
        if (editing === undefined) savedFlowKey.current = null;
        writePlace({ section, home, all, filters, flow: editing === undefined ? null : editing === null ? savedFlowKey.current ?? 'new' : flowKey(editing) }, quiet.current);
        quiet.current = false;
    }, [section, editing, pendingFlow, home, all, filters, opened]);
    const DISCARD = 'Leave this automation and discard unsaved changes?';
    useEffect(() => { leaveEditor.ask = () => !editorDirty.current || window.confirm(DISCARD); return () => { leaveEditor.ask = () => true; }; }, []);
    /** Goes to the place the address names */
    const follow = useCallback(() => {
        const place = readPlace();
        quiet.current = true;
        setSection(place.section);
        setFilters(place.filters);
        setAll(place.all);
        setHome(place.home);
        setPendingFlow(null);
        if (!place.flow) setEditing(undefined);
        else if (place.flow === 'new') setEditing(null);
        else setPendingFlow(place.flow);
        return place;
    }, [setHome]);
    // A chat was opened here from outside while the section is on screen
    const side = useAgentsSide(state => state.side), arrived = useAgentsSide(state => state.arrived), came = useRef(arrived);
    useEffect(() => { if (came.current !== arrived) { came.current = arrived; follow(); } }, [arrived, follow]);
    agentsChat.useAddress(side === 'chat');
    // Back and Forward move between the places written above
    useEffect(() => {
        const back = () => {
            if (!window.location.pathname.startsWith('/automation')) return;
            if (!leaveEditor.ask()) {
                writePlace({ section, home, all, filters, flow: editing ? flowKey(editing) : savedFlowKey.current ?? 'new' });
                return;
            }
            const place = follow();
            // On a phone Back shows the list of sections (AppShell); a step inside one section, such as closing a run, stays on its page
            if (place.section === section && useAgentsSide.getState().side === 'menu') window.setTimeout(showPage);
        };
        window.addEventListener('popstate', back);
        return () => window.removeEventListener('popstate', back);
    }, [editing, section, home, all, filters, follow]);

    // On a phone an automation opens on its canvas; Back shows its nodes
    const inEditor = editing !== undefined;
    useEffect(() => { if (inEditor && useAgentsSide.getState().side === 'menu') showPage(); }, [inEditor]);
    /** Reads the projects and the lists again */
    const readAgain = () => { void reloadPlaces(); void refresh(); refreshLive(); };
    const again = useRef(readAgain), readAt = useRef(Date.now());
    useEffect(() => { again.current = () => { readAt.current = Date.now(); readAgain(); }; });
    // What a chat made or changed shows when its answer ends
    const answering = useChatStore(state => state.streamingSessionId !== null);
    const answered = useRef(answering);
    useEffect(() => { if (answered.current && !answering) again.current(); answered.current = answering; }, [answering]);
    // A file or a project can have changed outside while the window was not looked at
    useEffect(() => {
        const back = () => { if (Date.now() - readAt.current > LOOK_AGAIN_MS) again.current(); };
        window.addEventListener('focus', back);
        return () => window.removeEventListener('focus', back);
    }, []);

    const openFlow = useCallback((flow: FlowSummary) => {
        // The editor works in the home of the moment it opens in
        useAgentsHome.getState().setHome(homeOfFlow(flow, useAgentsHome.getState().home));
        setEditing(flow);
    }, []);
    /** The automation a run was of, when it is still there */
    const openOfRun = (record: FlowRun) => {
        const of = all ? placeOfRun(record, places ?? [])?.home : home;
        const found = flows?.find(flow => flow.name === record.automation && homeOfFlow(flow, home) === of);
        if (found) openFlow(found); else toast.error(`${record.automation} is not there any more`);
    };
    const closeFlow = () => { setEditing(undefined); if (all) setHome(null); };
    const go = (to: Section, narrowed: Filters = {}) => { setSection(to); setFilters(narrowed); };
    const filter = useCallback((change: Filters) => {
        // Another tab and an open run are steps for Back; a filter is not
        quiet.current = !('tab' in change || 'run' in change);
        setFilters(now => Object.fromEntries(Object.entries({ ...now, ...change }).filter(([, value]) => value)));
    }, []);
    const choosePlace = (scope: Scope) => { setAll(scope.all); setHome(scope.home); setFilters(({ tab }) => tab ? { tab } : {}); };

    const savedHelper = (agent: HelperAgent, chatId: string, made: boolean) => {
        setHelping(null); setHelperChanged(count => count + 1);
        toast.success(made ? `${agent.name} was made. Its chat can ask it now.` : `${agent.name} was changed`);
        // The list has to show the new one: its chat can be in another place than the one on the page
        const at = helperData.chats?.find(chat => chat.id === chatId)?.project_id ?? null;
        if (made && !all && at !== home) setHome(at);
        if (made) go('helpers');
        void helperData.reload();
    };
    /** The automation with the list of chats beside it */
    const openChatsOf = (flow: FlowSummary) => { agentsChat.keep(undefined); setAgentsSide('chat'); openFlow(flow); showSidebar(); };
    /** A chat an automation keeps opens beside it */
    const besideAutomation = (chat: ChatSession) => {
        const of = homeOfSession(chat.engineProjectId), found = chat.automation && flows?.find(flow => flow.name === chat.automation && homeOfFlow(flow, home) === of);
        // In a place that is not on screen it is looked for there; one that is gone leaves the chat alone in the sidebar
        if (found) openFlow(found); else if (chat.automation && !readHomes.has(of)) void agentsChats?.open(chat, false).catch(() => undefined);
    };

    const importFile = async (picked: File) => {
        const to = importHome.current;
        try {
            const saved = await flowsApi.save({ text: await picked.text(), format: /\.json$/i.test(picked.name) ? 'json' : 'yaml' }, undefined, to);
            toast.success(`${saved.name} imported to ${nameOf(to)}`);
            await refresh();
        } catch (reason) {
            toast.error(`Could not import ${picked.name}: ${errorMessage(reason)}`);
        }
    };
    /** The place was chosen: the lists show it (or stay on all), and the canvas, the form or the file picker opens for it */
    const startNew = (to: Home, way: NewWay) => {
        setAsking(null);
        if (!all) setHome(to);
        if (way === 'canvas') { setHome(to); setEditing(null); }
        else if (way === 'chat') setNewAgent({ home: to });
        else { importHome.current = to; file.current?.click(); }
    };
    const moveAll = async (folder: string) => {
        if (!moving) return;
        setMovingBusy(true);
        const failed: string[] = [];
        for (const flow of moving) { try { await moveToFolder(flow, folder, homeOfFlow(flow, home)); } catch (reason) { failed.push(`${flow.name}: ${errorMessage(reason)}`); } }
        setMovingBusy(false); setMoving(null);
        if (failed.length) toast.error(`Not moved: ${failed.join('; ')}`); else toast.success(folder ? `Moved to ${folder}` : 'Removed from folder');
        await refresh();
    };
    const bulk = async (kind: 'on' | 'off' | 'remove', list: FlowSummary[]) => {
        if (kind === 'remove') { setRemoving(list); return; }
        for (const flow of list) if (flow.enabled !== (kind === 'on')) await setEnabled(flow, kind === 'on');
    };

    const running = liveHere.filter(isMoving).length;
    const homes: AgentsHome[] = [{ id: null, name: 'Personal', bases: personalFolder ? [personalFolder] : [] },
        ...projects.filter(inAgents).map(project => ({ id: project.id, name: project.name, bases: [...new Set([project.work_dir, project.folder])] }))];
    const sections: SidebarSection[] = [
        { id: 'all', items: [
            { id: 'home', label: TITLES.home.title, icon: LayoutDashboard },
            { id: 'workflows', label: TITLES.workflows.title, icon: Workflow, badge: flows?.length || undefined },
            { id: 'agents', label: TITLES.agents.title, icon: Bot, badge: agents.length || undefined },
            { id: 'helpers', label: TITLES.helpers.title, icon: Users },
            { id: 'runs', label: 'Runs', icon: History, badge: running || undefined },
            { id: 'approvals', label: 'Approvals', icon: ShieldCheck, badge: waiting || undefined },
            { id: 'connections', label: TITLES.connections.title, icon: KeyRound },
        ] },
    ];

    const ready = Boolean(flows && runs);
    /** What could not be read, beside what could */
    const problems = (placesError || (placesToRead > 1 && (failedPlaces.size > 0 || (readHomes.size > 0 && readHomes.size < placesToRead)))) && <>
            {placesError && <LoadProblem small text={`The projects could not be read, so only Personal is shown. ${placesError}`} onAgain={() => void reloadPlaces()} />}
            {placesToRead > 1 && flows && [...failedPlaces].map(([of, reason]) => <LoadProblem small key={of ?? ''} text={`${nameOf(of)} could not be read: ${reason}`} onAgain={() => void refreshFlows([of])} />)}
            {placesToRead > 1 && readHomes.size > 0 && readHomes.size + failedPlaces.size < placesToRead && <p role="status" className="text-sm text-[var(--text-muted)]">Reading places: {readHomes.size + failedPlaces.size} of {placesToRead}</p>}
    </>;
    const actions = { busy, onToggle: (flow: FlowSummary, on: boolean) => void setEnabled(flow, on), onRun: (flow: FlowSummary) => void run(flow),
        onOpen: openFlow, onRemove: (flow: FlowSummary) => setRemoving([flow]), onMove: setMoving };
    const shownSection = editing === undefined ? section : section === 'agents' ? 'agents' : 'workflows';
    const select = (id: string) => {
        if (!leaveEditor.ask()) return;
        closeFlow();
        setPendingFlow(null);
        go(id as Section);
        showPage();
        again.current();
    };
    /** One chat window only: in the sidebar, or in its flyout while the sidebar is folded */
    const navigation = (chat: boolean) => <SidebarMenuChat label="Agents" side={side} onSide={setAgentsSide} keepChat
        menu={<SidebarNav aria-label="Automation" sections={sections} activeId={shownSection} onSelect={select} />}
        chat={!chat ? null : pendingFlow ? <PageSkeleton variant="chat" label="Opening the automation" />
            : <AgentsSidebarChat home={home} homes={homes} nameOf={of => of === null ? 'Personal' : places?.find(place => place.home === of)?.name ?? 'A project that is not here'} onHome={to => { setAll(false); setHome(to); }} onPick={besideAutomation} />} />;
    const rootOf = (projectId?: string) => projectId ? projects.find(project => project.id === projectId)?.work_dir : personalFolder;

    return <>
        {/* An open automation puts its nodes panel in the sidebar instead (`FlowStudio`); its toolbar's back arrow returns here */}
        {editing === undefined && sidebar && createPortal(navigation(true), sidebar)}
        {editing === undefined && flyout && createPortal(navigation(!sidebar), flyout)}
        <Pane>
        {editing !== undefined ? <FlowStudio key={`${home ?? ''}/${editing ? flowKey(editing) : 'new'}`} target={editing ?? undefined} dirtyRef={editorDirty} sidebar={sidebar} flyout={flyout} rootOf={rootOf} placeName={nameOf(home)}
            onClose={closeFlow} onSaved={saved => {
                savedFlowKey.current = flowKey(saved);
                writePlace({ section, home, all, filters, flow: savedFlowKey.current }, true);
                void refresh();
            }} onCreated={() => void refresh()} /> : <>
        <input ref={file} type="file" accept=".yaml,.yml,.json" hidden onChange={event => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void importFile(picked); }} />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                <PageBar onBack={from ? back : undefined} title={TITLES[section].title} actions={<>
                    <IconButton size="sm" title="Refresh" aria-label="Refresh" onClick={() => { again.current(); if (section === 'helpers') void helperData.reload(); }}><RefreshCw size={16} /></IconButton>
                    {section === 'connections' && home !== null && <Button size="sm" aria-label="New connection" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /><span>New<span className="hidden sm:inline"> connection</span></span></Button>}
                    {section === 'helpers' && <Button size="sm" aria-label="New helper agent" onClick={() => setHelping('new')}><Plus className="h-4 w-4" />New</Button>}
                    {(section === 'home' || section === 'workflows' || section === 'agents') && <Button size="sm" aria-label="New" onClick={() => setAsking({ way: section === 'agents' ? 'chat' : 'canvas' })}><Plus className="h-4 w-4" />New</Button>}
                </>}>
                    {places && <PlaceChooser scope={{ all, home }} places={places} withAll={!ONE_PLACE.has(section)} onChange={choosePlace} />}
                    <p className="hidden min-w-0 truncate text-sm text-[var(--text-muted)] lg:block">{TITLES[section].text}</p>
                </PageBar>
                {section === 'runs' ? <>
                    {problems && <div className="space-y-sm px-md pt-sm">{problems}</div>}
                    <RunsPage runs={runs} error={runsError} flows={flows ?? []} places={places ?? []} all={all} home={home} placeOf={placeOf} busy={busy} filters={filters} onFilter={filter}
                        onAgain={() => void refresh()} onMore={moreRuns && (() => void moreRuns())} loadingMore={loadingRuns}
                        onRerun={(record, step) => void rerunFrom(record, step)} onStop={record => void stop(record)} onOpenAutomation={openOfRun} onSeeAutomations={() => go('workflows')}
                        asksOf={record => everyAsk.filter(ask => ofRun(ask.item, record.run_id)).map(ask => <ApprovalCard small key={ask.item.id} ask={ask} onDecide={approved => decide(ask, approved)} />)} />
                </> : section === 'approvals' ? <ApprovalsPage asks={asks} elsewhere={everyAsk.length - asks.length} stuck={stuck} others={liveHere.filter(record => record.status === 'waiting' && record.waiting_for?.kind !== 'approval').length} asksError={approvals.error} onDecide={decide}
                    failed={runs} error={runsError} onAgain={() => void refreshRuns()} onMore={moreRuns && (() => void moreRuns())} loadingMore={loadingRuns}
                    places={places ?? []} all={all} filters={filters} onFilter={filter} onOpenRun={runId => go('runs', { run: runId })} onShowAll={() => choosePlace({ all: true, home: null })} onShowWaiting={() => go('runs', { status: 'waiting' })} /> : section === 'helpers' ? <>
                    {placesError && <div className="px-md pt-sm">{problems}</div>}
                    <HelpersPage helpers={helperData.helpers} left={helperData.left} error={helperData.error} onAgain={() => void helperData.reload()} scope={scope} nameOf={nameOf} filters={filters} onFilter={filter} changed={helperChanged}
                        onNew={() => setHelping('new')} onEdit={(helper, agent) => setHelping({ helper, agent })} onOpenChat={chatId => void openChat(chatId)} />
                </> : <main className="flex-1 overflow-y-auto custom-scrollbar">
                    <div className="mx-auto w-full max-w-[1400px] space-y-md px-md py-md sm:px-xl sm:py-xl">
                        {problems}
                        {(error || runsError) && <LoadProblem text={error || runsError} onAgain={() => void refresh()} />}
                        {!error && !runsError && !ready && section !== 'connections' && <PageSkeleton variant="workspace" label="Reading automations" />}
                        {ready && section === 'home' && <AutomationHome flows={flows!} runs={runs!} capped={Boolean(moreRuns)} live={liveHere} asks={asks} waiting={waiting} places={places ?? []} all={all} busy={busy} keyOf={runKey} placeOf={placeOf}
                            onDecide={decide} onGo={go} onOpen={openFlow} onToggle={actions.onToggle} onNew={() => setAsking({ way: 'canvas' })} />}
                        {ready && section === 'workflows' && <WorkflowsPage flows={flows!} folders={folders} unread={unread} openHomes={openHomes} chats={chatCounts} onChats={openChatsOf} actions={actions} nameOf={nameOf} all={all} filters={filters} onFilter={filter}
                            places={places ?? []} readHomes={readHomes} onNew={to => setAsking({ way: 'canvas', home: to })} onBulk={(kind, list) => void bulk(kind, list)} />}
                        {ready && section === 'agents' && <AgentsPage agents={agents} busy={busy} placeOf={placeOf} filters={filters} onFilter={filter} onNew={() => setAsking({ way: 'chat' })} onOpen={openFlow} onToggle={actions.onToggle} />}
                        {section === 'connections' && places && <ConnectionsPage key={home ?? ''} home={home} places={places} flows={flows} filters={filters} onFilter={filter} onPlace={to => choosePlace({ all: false, home: to })} onOpen={openFlow}
                            adding={adding} onAdding={setAdding} />}
                    </div>
                </main>}
            </div>

        {moving && <MoveDialog count={moving.length} folders={[...new Set(Object.values(folders).filter(Boolean))].sort()} busy={movingBusy}
            start={moving.length === 1 ? folders[flowId(moving[0])] ?? '' : ''} onMove={folder => void moveAll(folder)} onClose={() => setMoving(null)} />}
        {asking && places && <NewDialog places={places} scope={asking.home === undefined ? { all, home } : { all: false, home: asking.home }} way={asking.way} onNext={startNew} onHelper={() => { setAsking(null); setHelping('new'); }} onClose={() => setAsking(null)} />}
        {helping && <HelperDialog chats={helperData.chats} error={helperData.error} onAgain={() => void helperData.reload()} scope={scope} nameOf={nameOf} edit={helping === 'new' ? undefined : helping} onClose={() => setHelping(null)}
            onSaved={(agent, chatId) => savedHelper(agent, chatId, helping === 'new')} />}
        {newAgent && <NewAgentDialog home={newAgent.home} placeName={nameOf(newAgent.home)} onClose={() => setNewAgent(null)} onCreated={flow => { setNewAgent(null); toast.success(`${flow.name} was made. Turn it on to use it in chats.`); go('agents'); void refresh(); }} />}
        <Dialog open={Boolean(confirmation)} size="sm"
            title={`Enable ${confirmation?.flow.name ?? 'automation'}?`}
            description={confirmation ? <PermissionsText asked={confirmation} /> : ''}
            onClose={cancelConfirmation}
            actions={[
                { label: 'Cancel', onClick: cancelConfirmation },
                { label: 'Confirm and enable', onClick: confirm },
            ]} />
        <Dialog open={Boolean(removing)} size="sm" tone="danger"
            title={removing?.length === 1 ? `Remove ${removing[0].name}?` : `Remove ${removing?.length ?? 0} automations?`}
            description="The automation files and their run records are deleted. Runs in progress are not cancelled."
            onClose={() => setRemoving(null)}
            actions={[
                { label: 'Cancel', onClick: () => setRemoving(null) },
                { label: 'Remove', danger: true, onClick: () => { const list = removing ?? []; setRemoving(null); void (async () => { for (const flow of list) await remove(flow); })(); } },
            ]} />
        </>}
        </Pane>
    </>;
}

export default AutomationWorkspace;
