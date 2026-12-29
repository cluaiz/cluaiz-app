import { useState } from 'react';
import { Info, Settings } from '@cluaiz/ui/icon';
import { BackButton, Button } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
import { Tabs } from '@cluaiz/ui/navigation';
import * as NotebookIcons from '../icons';
import { joinPath } from '../disk/diskApi';
import { openWorkRoute, type WorkRoute } from '../workNavigation';
import { HomeArtifacts } from '../../library/components/ArtifactsPage';
import { HomeTasks } from '../../tasks';
import { CheckSquare } from '@cluaiz/ui/icon/lucide';
import { useArtifactsOffered } from '../../../store/library/useArtifactItems';
import { SourcesPage } from '../../sources/SourcesPage';
import { addSourceMenu } from '../../sources/addSourceMenu';
import { DiskFolder } from '../disk/DiskFolder';
import { homeTiles } from '../homeTiles';
import { AgentsFolder } from './AgentsFolder';
import { AgentsGuide } from '../../automation/home/AgentsGuide';
import { HomeSettings } from '../../automation/settings/HomeSettings';
import { AgentFile } from '../../automation/files/AgentFile';
import { useAgentsPaths } from '../../automation/files/useAgentsPaths';
import { useAgentsProjects } from '../../automation/projects/useAgentsProjects';

/** Personal's settings hold what every home shares: the agent_files.json choices and the global CLUAIZ.md */
function HomeSettingsDialog({ title, projectId, base, onClose }: { title: string; projectId?: string; base: string; onClose: () => void }) {
    const paths = useAgentsPaths();
    const projects = useAgentsProjects();
    const [tab, setTab] = useState<'files' | 'global'>('files');
    const project = projectId ? projects.all?.find(item => item.id === projectId) : undefined;
    const file = paths?.home && joinPath(paths.home, 'config', 'agent_files.json');
    return <Dialog open onClose={onClose} size="lg" title={`${title} settings`}>
        {projectId ? (project ? <HomeSettings project={project} projects={[project]} base={base} file={file} />
            : <p role="status" className="text-base text-[var(--text-secondary)]">{projects.error || 'Reading the project…'}</p>)
            : <>
                <Tabs<'files' | 'global'> className="mb-lg" aria-label="Settings" value={tab} onChange={setTab}
                    items={[{ id: 'files', label: 'What chats get' }, { id: 'global', label: 'CLUAIZ.md' }]} />
                {tab === 'files' && <HomeSettings projects={projects.all ?? []} base={base} file={file} />}
                {tab === 'global' && (paths?.home
                    ? <AgentFile folder={paths.home} name="CLUAIZ.md" what="The global rules: read first in every chat, for Personal and every project." />
                    : <p role="status" className="text-base text-[var(--text-secondary)]">{paths?.error ?? 'Reading…'}</p>)}
            </>}
    </Dialog>;
}

/** The agent files of Personal or of one project, inside Work: a header with the guide and the settings, then the folder */
export function AgentsPage({ base, title, text, route, projectId, onBack, sizesFrom }: {
    base?: string; title: string; text?: string; route: WorkRoute; projectId?: string; onBack?: () => void;
    /** The folder whose view and size choices these tiles follow (the project's own page) */
    sizesFrom?: string;
}) {
    const where = text ?? (base ? joinPath(base, '.agents') : projectId ? 'This project does not have a folder on disk.' : 'Reading…');
    const [guide, setGuide] = useState(false);
    const [settings, setSettings] = useState(false);
    const header = <header className="mb-lg flex shrink-0 items-center gap-sm">
        {onBack && <BackButton onClick={onBack} label={`Back to ${title}`} />}
        <div className="min-w-0 flex-1">
            <h1 className="truncate text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
            <p className="truncate text-sm text-[var(--text-muted)]" title={where}>{where}</p>
        </div>
        <Button size="icon" variant="ghost" title="How agent files work" aria-label="How agent files work" onClick={() => setGuide(true)}><Info className="h-4 w-4" /></Button>
        {base && <Button size="icon" variant="ghost" title={`${title} settings`} aria-label={`${title} settings`} onClick={() => setSettings(true)}><Settings className="h-4 w-4" /></Button>}
    </header>;
    return <section data-work-scroll aria-label={`${title} agent files`} className="flex min-h-0 flex-1 flex-col overflow-clip pb-md">
        <div className={`mx-auto flex min-h-0 w-full flex-1 flex-col px-md ${route.file ? '' : 'pt-xl'}`}>
            {base ? <AgentsFolder base={base} homeName={title} route={route} projectId={projectId} header={header} sizesFrom={sizesFrom ?? base} />
                : header}
        </div>
        <AgentsGuide open={guide} onClose={() => setGuide(false)} />
        {settings && base && <HomeSettingsDialog title={title} projectId={projectId} base={base} onClose={() => setSettings(false)} />}
    </section>;
}

/** Personal in Work, for chats with no project: its `artifacts`, `.agents` and `sources` side by side, as in a project */
export function PersonalPage({ route }: { route: WorkRoute }) {
    const paths = useAgentsPaths(), artifacts = useArtifactsOffered();
    const base = paths?.personal;
    const home = base ? { base, work: base, name: 'Personal' } : undefined;
    const top = () => openWorkRoute({ viewId: route.viewId });
    if (route.area === 'artifacts') return <HomeArtifacts name="Personal" route={route} onBack={top} />;
    if (route.area === 'tasks') return <HomeTasks name="Personal" route={route} onBack={top} />;
    if (home && route.area === 'sources') return <SourcesPage home={home} route={route} onBack={top} />;
    if (!home || route.area === 'agent') return <AgentsPage base={base} title="Personal" route={route} text={paths?.error} onBack={top} />;
    // The same folder also holds the projects and the chats' data, which have their own pages
    return <section data-work-scroll aria-label="Personal" className="flex min-h-0 flex-1 flex-col overflow-clip pb-md">
        <div className="mx-auto flex min-h-0 w-full flex-1 flex-col px-md pt-xl">
            <DiskFolder root={home.base} rootName="Personal" route={{ ...route, trail: [], file: undefined }} onlyFixed fixed={homeTiles(home.base, 'Personal', route, undefined, artifacts)}
                header={<div className="mb-lg flex items-center justify-between gap-md"><h1 className="truncate text-2xl font-bold text-[var(--text-primary)]">Personal</h1>
                    <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => openWorkRoute({ viewId: route.viewId, area: 'tasks' })}><CheckSquare size={14} aria-hidden="true" /> Tasks</Button></div>}
                creators={addSourceMenu(route)} newPage={false} newFolder={false} canUpload={false} emptyWhenMissing />
        </div>
    </section>;
}
