import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Bot, History, KeyRound, LayoutDashboard, MessageSquarePlus, RefreshCw, ShieldCheck, Workflow } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { BackButton, Button } from '@cluaiz/ui/button';
import { SidebarNav, type SidebarSection } from '@cluaiz/ui/layout';
import { useAgentsHome } from '../../store/workspace/useAgentsHome';
import { EngineOfflineGuard } from '../settings/EngineOfflineGuard';
import { flowsApi, type FlowSummary } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { FlowStudio } from './studio/FlowStudio';
import { AutomationHome, type Section } from './home/AutomationHome';
import { isAgent } from './home/WorkflowRow';
import { WorkflowsPage } from './workflows/WorkflowsPage';
import { AgentsPage } from './agents/AgentsPage';
import { NewAgentDialog } from './agents/NewAgentDialog';
import { ApprovalsPage } from './approvals/ApprovalsPage';
import { useAutomationApprovals } from './approvals/RunApprovals';
import { ConnectionsPage } from './connections/ConnectionsPage';
import { RunList } from './RunList';
import { MoveDialog } from './folders/MoveDialog';
import { moveToFolder, useFlowFolders } from './folders/flowFolders';
import { PermissionsText } from './PermissionsText';
import { flowKey, homeOfFlow, useFlows } from './useFlows';
import { readPlace, writePlace } from './automationRoute';
import { useAgentsProjects } from './projects/useAgentsProjects';
import { useAgentsPaths } from './files/useAgentsPaths';
import { ActivityPage } from './home/ActivityPage';
import { AgentsChat } from './chat/AgentsChat';
import type { AgentsHome } from './chat/useSlashItems';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { WORK_URL_EVENT } from '../../core/router';

/** `undefined`: the sections; `null`: a new workflow; a flow: that flow's file */
type Editing = FlowSummary | null | undefined;

const Pane = ({ children }: { children: React.ReactNode }) =>
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-[var(--bg-primary)] font-sans"><EngineOfflineGuard>{children}</EngineOfflineGuard></div>;

const TITLES: Record<Section, { title: string; text: string }> = {
    chat: { title: 'New chat', text: 'Ask the AI to make or change an automation' },
    home: { title: 'Overview', text: 'Every automation here, and what needs you' },
    activity: { title: 'Activity', text: 'What the Engine did: models, tools, files, runs' },
    workflows: { title: 'Automations', text: 'Steps the Engine runs on a trigger' },
    agents: { title: 'Chat tools', text: 'Automations your chats can use as tools' },
    runs: { title: 'Runs', text: 'Every run, step by step' },
    approvals: { title: 'Approvals', text: 'Requests and runs waiting for your yes' },
    connections: { title: 'Connections', text: 'Saved keys for HTTPS APIs, by name' },
};

/** Owns the Automation section's navigation and renders it in the App shell's sidebar slots. Agent files (Personal and
 * each project's `.agents/`) are in Work; a link from there opens a project's automations here (`home` in the address). */
export function AutomationWorkspace({ sidebar, flyout }: { sidebar: HTMLDivElement | null; flyout: HTMLDivElement | null }) {
    // The address is the source of the place: a refresh or a copied link opens the same section or workflow
    const [section, setSection] = useState<Section>(() => readPlace().section);
    const [editing, setEditing] = useState<Editing>(() => readPlace().flow === 'new' ? null : undefined);
    /** A workflow named in the address, opened once the list has it */
    const [pendingFlow, setPendingFlow] = useState<string | null>(() => { const flow = readPlace().flow; return flow && flow !== 'new' ? flow : null; });
    const [removing, setRemoving] = useState<FlowSummary[] | null>(null);
    const [moving, setMoving] = useState<FlowSummary[] | null>(null);
    const [movingBusy, setMovingBusy] = useState(false);
    const [newAgent, setNewAgent] = useState(false);
    const editorDirty = useRef(false);
    const savedFlowKey = useRef<string | null>(null);
    const file = useRef<HTMLInputElement>(null);
    const data = useFlows();
    const { flows, flowsHome, runs, error, busy, refresh, setEnabled, run, remove, rerunFrom, confirmation, confirm, cancelConfirmation, moreRuns, loadingRuns } = data;
    const { folders, reading } = useFlowFolders(flows);
    const agents = useMemo(() => (flows ?? []).filter(isAgent), [flows]);
    const asks = useAutomationApprovals(true).items.length;
    const waiting = (runs ?? []).filter(item => item.status === 'waiting').length + asks;
    // The home is Personal, or the project the address names; every list and call works in it
    const { home, setHome } = useAgentsHome();
    /** The address names the home once, when the section opens */
    const [opened, setOpened] = useState(false);
    useEffect(() => { setHome(readPlace().home); setOpened(true); }, [setHome]);
    const projects = useAgentsProjects();
    const homeProject = projects.all?.find(project => project.id === home);
    const homeName = home ? homeProject?.name ?? home : 'Personal';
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
        if (!pendingFlow || !flows || flowsHome !== home) return;
        const found = flows.find(flow => flowKey(flow) === pendingFlow);
        setPendingFlow(null);
        if (found) setEditing(found); else { toast.error(`Automation ${pendingFlow} was not found`); writePlace({ section, home, flow: null }, true); }
    }, [pendingFlow, flows, flowsHome, home]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (pendingFlow || !opened) return;
        if (editing === undefined) savedFlowKey.current = null;
        writePlace({ section, home, flow: editing === undefined ? null : editing === null ? savedFlowKey.current ?? 'new' : flowKey(editing) });
    }, [section, editing, pendingFlow, home, opened]);
    // Back and Forward move between the places written above
    useEffect(() => {
        const back = () => {
            if (!window.location.pathname.startsWith('/automation')) return;
            if (editorDirty.current && !window.confirm('Leave this automation and discard unsaved changes?')) {
                writePlace({ section, home, flow: editing ? flowKey(editing) : savedFlowKey.current ?? 'new' });
                return;
            }
            const place = readPlace();
            setSection(place.section);
            setHome(place.home);
            setPendingFlow(null);
            if (!place.flow) setEditing(undefined);
            else if (place.flow === 'new') setEditing(null);
            else setPendingFlow(place.flow);
        };
        window.addEventListener('popstate', back);
        return () => window.removeEventListener('popstate', back);
    }, [editing, section, home, setHome]);

    // On a phone an automation opens on its canvas; Back shows its nodes
    const inEditor = editing !== undefined;
    useEffect(() => { if (inEditor) showPage(); }, [inEditor]);

    const importFile = async (picked: File) => {
        try {
            const saved = await flowsApi.save({ text: await picked.text(), format: /\.json$/i.test(picked.name) ? 'json' : 'yaml' });
            toast.success(`${saved.name} imported`);
            await refresh();
        } catch (reason) {
            toast.error(`Could not import ${picked.name}: ${errorMessage(reason)}`);
        }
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

    const running = (runs ?? []).filter(item => item.status === 'running' || item.status === 'queued').length;
    const paths = useAgentsPaths();
    const homes: AgentsHome[] = [{ id: null, name: 'Personal', bases: paths?.personal ? [paths.personal] : [] },
        ...projects.added.map(project => ({ id: project.id, name: project.name, bases: [...new Set([project.work_dir, project.folder])] }))];
    const sections: SidebarSection[] = [
        { id: 'all', items: [
            { id: 'chat', label: 'New chat', icon: MessageSquarePlus },
            { id: 'home', label: TITLES.home.title, icon: LayoutDashboard },
            { id: 'workflows', label: TITLES.workflows.title, icon: Workflow, badge: flows?.length || undefined },
            { id: 'agents', label: TITLES.agents.title, icon: Bot, badge: agents.length || undefined },
            { id: 'activity', label: TITLES.activity.title, icon: Activity },
            { id: 'runs', label: 'Runs', icon: History, badge: running || undefined },
            { id: 'approvals', label: 'Approvals', icon: ShieldCheck, badge: waiting || undefined },
            { id: 'connections', label: TITLES.connections.title, icon: KeyRound },
        ] },
    ];

    const ready = Boolean(flows && runs);
    const actions = { busy, onToggle: (flow: FlowSummary, on: boolean) => void setEnabled(flow, on), onRun: (flow: FlowSummary) => void run(flow),
        onOpen: setEditing, onRemove: (flow: FlowSummary) => setRemoving([flow]), onMove: setMoving };
    const shownSection = editing === undefined ? section : section === 'agents' ? 'agents' : 'workflows';
    const select = (id: string) => {
        if (editorDirty.current && !window.confirm('Leave this automation and discard unsaved changes?')) return;
        setEditing(undefined);
        setPendingFlow(null);
        setSection(id as Section);
        showPage();
        void refresh();
    };
    const navigation = <SidebarNav aria-label="Automation" sections={sections} activeId={shownSection} onSelect={select} />;

    return <>
        {/* An open automation puts its nodes panel in the sidebar instead (`FlowStudio`); its toolbar's back arrow returns here */}
        {editing === undefined && sidebar && createPortal(navigation, sidebar)}
        {editing === undefined && flyout && createPortal(navigation, flyout)}
        <Pane>
        {editing !== undefined ? <FlowStudio key={`${home ?? ''}/${editing ? flowKey(editing) : 'new'}`} target={editing ?? undefined} dirtyRef={editorDirty} sidebar={sidebar} flyout={flyout} chatRoot={homeProject?.work_dir ?? paths?.personal}
            onClose={() => setEditing(undefined)} onSaved={saved => {
                savedFlowKey.current = flowKey(saved);
                writePlace({ section, home, flow: savedFlowKey.current }, true);
                void refresh();
            }} onCreated={() => void refresh()} /> : <>
        <input ref={file} type="file" accept=".yaml,.yml,.json" hidden onChange={event => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void importFile(picked); }} />
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                {/* The page bar rule (PageBar): 40px high, 12px padding, 12px between parts */}
                <header className="flex h-10 shrink-0 items-center justify-between gap-md border-b border-[var(--border-color)] px-md">
                    <div className="flex min-w-0 items-center gap-md">
                        {from && <BackButton onClick={back} />}
                        <h1 className="text-base font-semibold text-[var(--text-primary)]">{home ? <span className="text-[var(--text-muted)]">{homeName} › </span> : null}{TITLES[section].title}</h1>
                        <p className="hidden truncate text-sm text-[var(--text-muted)] sm:block">{TITLES[section].text}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-sm">
                        {section !== 'chat' && <Button size="icon" variant="ghost" title="Refresh" aria-label="Refresh" onClick={() => void refresh()}><RefreshCw className="h-4 w-4" /></Button>}
                    </div>
                </header>
                {section === 'chat' ? <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <AgentsChat projectId={home ?? undefined} root={homeProject?.work_dir ?? paths?.personal} homes={homes} onHome={setHome} />
                </div> : <main className="flex-1 overflow-y-auto custom-scrollbar">
                    <div className="mx-auto w-full max-w-[1400px] px-xl py-xl">
                        {error && <p role="alert" className="text-base text-[var(--status-error)]">{error}</p>}
                        {!error && !ready && <p role="status" className="text-base text-[var(--text-secondary)]">Reading automations…</p>}
                        {ready && section === 'home' && <AutomationHome flows={flows!} runs={runs!} busy={busy} onGo={setSection} onOpen={setEditing} onToggle={actions.onToggle}
                            onNew={() => setEditing(null)} onNewAgent={() => setNewAgent(true)} onImport={() => file.current?.click()} />}
                        {ready && section === 'activity' && <ActivityPage runs={runs!} />}
                        {ready && section === 'workflows' && <WorkflowsPage flows={flows!} runs={runs!} folders={folders} reading={reading} actions={actions}
                            onNew={() => setEditing(null)} onImport={() => file.current?.click()} onBulk={(kind, list) => void bulk(kind, list)} />}
                        {ready && section === 'agents' && <AgentsPage agents={agents} busy={busy} onNew={() => setNewAgent(true)} onOpen={setEditing} onToggle={actions.onToggle} />}
                        {ready && section === 'runs' && <RunList runs={runs!} busy={busy} onRerun={(record, step) => void rerunFrom(record, step)}
                            onMore={moreRuns && (() => void moreRuns())} loadingMore={loadingRuns} />}
                        {ready && section === 'approvals' && <ApprovalsPage runs={runs!} busy={busy} onRerun={(record, step) => void rerunFrom(record, step)} />}
                        {section === 'connections' && <ConnectionsPage />}
                    </div>
                </main>}
            </div>

        {moving && <MoveDialog count={moving.length} folders={[...new Set(Object.values(folders).filter(Boolean))].sort()} busy={movingBusy}
            start={moving.length === 1 ? folders[flowKey(moving[0])] ?? '' : ''} onMove={folder => void moveAll(folder)} onClose={() => setMoving(null)} />}
        {newAgent && <NewAgentDialog onClose={() => setNewAgent(false)} onCreated={flow => { setNewAgent(false); toast.success(`${flow.name} created. Turn on Use in chat to offer it to chats.`); setSection('agents'); void refresh(); }} />}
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
