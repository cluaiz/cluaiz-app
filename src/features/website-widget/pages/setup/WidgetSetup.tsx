import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, FactList } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Check } from '@cluaiz/ui/icon';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig } from '../../studio/types';
import type { StudioTabId } from '../../widgetNavStore';

export interface WidgetSetupProps {
    config: WidgetStudioConfig;
    projectId: string;
    projects: { id: string; name: string }[];
    projectsLoading: boolean;
    projectsError: boolean;
    readOnly: boolean;
    onRetryProjects(): void;
    onSelectProject(projectId: string): void;
    onToggleStatus(): void;
    onOpenProject(): void;
    onManageTeam(): void;
    onOpenTab(tab: StudioTabId): void;
}

/** Below the snippet on Installation: what stood on the old Overview and is needed once, before the widget goes live */
export function WidgetSetup({ config, projectId, projects, projectsLoading, projectsError, readOnly, onRetryProjects, onSelectProject, onToggleStatus, onOpenProject, onManageTeam, onOpenTab }: WidgetSetupProps) {
    const project = projects.find(one => one.id === projectId), { identity, behavior, content } = config, active = config.status === 'active';
    const steps = [
        { id: 'look', title: 'Look and greeting', text: `${identity.name || 'No name yet'}, ${config.window.theme} theme`, done: Boolean(identity.name.trim() && identity.greeting.trim()), action: 'Open Launcher', open: () => onOpenTab('launcher') },
        { id: 'knowledge', title: 'Knowledge for the AI', text: project ? `Answers come from ${project.name}.` : 'Choose a project below. Its files and notes give the answers.', done: Boolean(project), action: 'Open Knowledge', open: () => onOpenTab('knowledge') },
    ];
    return <div className="mx-auto flex w-full max-w-4xl flex-col gap-lg pb-2xl">
        <Card padding="md">
            <CardHeader actions={<div className="flex items-center gap-sm"><Badge tone={active ? 'success' : 'warning'}>{active ? 'Active' : 'Paused'}</Badge>
                <ToggleSwitch size="sm" active={active} disabled={readOnly} aria-label="Widget is active" onToggle={onToggleStatus} /></div>}>
                <CardTitle>{identity.name || 'Your widget'}</CardTitle>
                <CardDescription>Before you go live, check the look and what the AI knows.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-md">
                {steps.map(step => <div key={step.id} className="flex flex-wrap items-center justify-between gap-md">
                    <div className="flex min-w-0 flex-1 basis-48 items-center gap-md">
                        <Badge tone={step.done ? 'success' : 'neutral'} icon={step.done ? <Check size={12} /> : undefined}>{step.done ? 'Done' : 'To do'}</Badge>
                        <div className="min-w-0"><div className="text-sm font-medium text-[var(--text-primary)]">{step.title}</div><div className="text-sm text-[var(--text-secondary)] [overflow-wrap:anywhere]">{step.text}</div></div></div>
                    <Button variant="outline" size="sm" onClick={step.open}>{step.action}</Button></div>)}
                <FactList items={[{ label: 'Quick replies', value: content.quickReplies.length }, { label: 'Common questions', value: content.faqs.length }, { label: 'Allowed websites', value: behavior.allowedOrigins.length },
                    { label: 'Wait for a person', value: `${behavior.handoffTimeoutSecs} seconds, then the AI goes on` }, { label: 'AI takes over again', value: `after ${behavior.aiReturnHours} hours` }]} />
            </CardContent>
        </Card>
        <div className="grid gap-lg md:grid-cols-2">
            <Card padding="md">
                <CardHeader><CardTitle>Project</CardTitle><CardDescription>It holds the instructions, files and internal chats of the widget.</CardDescription></CardHeader>
                <CardContent className="flex flex-col gap-md">
                    {projectsError ? <Button variant="outline" size="sm" onClick={onRetryProjects}>Load the projects again</Button>
                        : projectsLoading ? <PageSkeleton variant="cards" count={2} label="Loading projects" />
                        : <Dropdown disabled={readOnly} size="sm" value={projectId} options={[{ value: '', label: 'No project' }, ...projects.map(({ id, name }) => ({ value: id, label: name }))]} onChange={onSelectProject} />}
                    {project && <Button variant="outline" size="sm" onClick={onOpenProject}>Open project</Button>}
                </CardContent>
            </Card>
            <Card padding="md">
                <CardHeader><CardTitle>Team</CardTitle><CardDescription>Who can answer visitors, see leads and change the widget.</CardDescription></CardHeader>
                <CardContent><Button variant="outline" size="sm" onClick={onManageTeam}>Manage organization</Button></CardContent>
            </Card>
        </div>
    </div>;
}
