import { Button } from '@cluaiz/ui/button';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardStat, CardTitle } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import * as Icons from '@cluaiz/ui/icon';
import { Dropdown } from '@cluaiz/ui/select';
import type { WidgetStudioConfig } from '../studio/types';
import type { StudioTab } from '../studio/StudioEditor';

export type WorkspacePage = 'overview' | 'studio' | 'inbox' | 'crm';

interface ProjectOption {
    id: string;
    name: string;
}

export function OverviewPage({
    config,
    projectId,
    scriptUrl,
    projects,
    projectsLoading,
    projectsError,
    readOnly,
    onRetryProjects,
    onSelectProject,
    onToggleStatus,
    onOpenWork,
    onManageOrg,
    onNavigate,
}: {
    config: WidgetStudioConfig;
    projectId: string;
    scriptUrl: string;
    projects: ProjectOption[];
    projectsLoading: boolean;
    projectsError: boolean;
    readOnly: boolean;
    onRetryProjects: () => void;
    onSelectProject: (projectId: string) => void;
    onToggleStatus: () => void;
    onOpenWork: () => void;
    onManageOrg: () => void;
    onNavigate: (page: WorkspacePage, studioTab?: StudioTab) => void;
}) {
    const linkedProject = projects.find(item => item.id === projectId);
    const checklist = [
        {
            id: 'project',
            title: 'Link a Work project',
            desc: linkedProject ? `Connected to ${linkedProject.name}` : 'Connect instructions, files, and project chats.',
            done: Boolean(linkedProject),
            actionLabel: linkedProject ? 'Open in Work' : 'Choose below',
            onAction: () => { if (linkedProject) onOpenWork(); },
        },
        {
            id: 'design',
            title: 'Customize launcher & chat window',
            desc: `${config.identity.name} · ${config.window.theme} theme · ${config.launcher.shape} launcher.`,
            done: Boolean(config.identity.name.trim() && config.identity.greeting.trim()),
            actionLabel: 'Open Studio',
            onAction: () => onNavigate('studio', 'launcher'),
        },
        {
            id: 'content',
            title: 'Add quick replies & FAQs',
            desc: `${config.content.quickReplies.length} quick replies and ${config.content.faqs.length} FAQs ready.`,
            done: config.content.faqs.length > 0 && config.content.quickReplies.length > 0,
            actionLabel: 'Edit content',
            onAction: () => onNavigate('studio', 'content'),
        },
        {
            id: 'install',
            title: 'Configure script & allowed domains',
            desc: scriptUrl ? 'Hosted script URL saved.' : 'Add your hosted script URL to copy the embed snippet.',
            done: Boolean(scriptUrl),
            actionLabel: 'Installation',
            onAction: () => onNavigate('studio', 'install'),
        },
    ];

    return (
        <div className="flex flex-col gap-lg">
            <Card padding="md">
                <CardHeader
                    actions={
                        <div className="flex items-center gap-sm">
                            <Badge tone={config.status === 'active' ? 'success' : 'warning'}>
                                {config.status === 'active' ? 'Active' : 'Paused'}
                            </Badge>
                            <ToggleSwitch
                                size="sm"
                                active={config.status === 'active'}
                                disabled={readOnly}
                                aria-label="Toggle widget active status"
                                onToggle={onToggleStatus}
                            />
                        </div>
                    }
                >
                    <CardTitle>{config.identity.name || 'Website Chat Widget'}</CardTitle>
                    <CardDescription>
                        Design your launcher and chat window live, connect a Work project, then handle handovers and leads from the App.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-sm">
                    <Button size="sm" onClick={() => onNavigate('studio', 'window')}>
                        <Icons.Palette size={14} aria-hidden="true" /> Open Widget Studio
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onNavigate('inbox')}>
                        <Icons.Inbox size={14} aria-hidden="true" /> Open Inbox
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onNavigate('studio', 'install')}>
                        <Icons.Code size={14} aria-hidden="true" /> Get embed script
                    </Button>
                </CardContent>
            </Card>

            <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-4">
                <Card padding="md">
                    <CardStat label="Quick replies" value={config.content.quickReplies.length} delta="Starter prompts" />
                </Card>
                <Card padding="md">
                    <CardStat label="FAQs" value={config.content.faqs.length} delta="In FAQ view" />
                </Card>
                <Card padding="md">
                    <CardStat label="Allowed domains" value={config.behavior.allowedOrigins.length} delta="CORS allow-list" />
                </Card>
                <Card padding="md">
                    <CardStat label="Handoff timeout" value={`${config.behavior.handoffTimeoutSecs}s`} delta={`AI return ${config.behavior.aiReturnHours}h`} />
                </Card>
            </div>

            <Card padding="md">
                <CardHeader>
                    <CardTitle>Launch checklist</CardTitle>
                    <CardDescription>Complete these four steps to go live on your website.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-sm">
                    {checklist.map((step, index) => (
                        <div
                            key={step.id}
                            className="flex flex-wrap items-center justify-between gap-md rounded-lg bg-[var(--bg-primary)] px-md py-sm"
                        >
                            <div className="flex min-w-0 items-center gap-md">
                                <span
                                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                                        step.done
                                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]'
                                            : 'border border-[var(--border-color)] text-[var(--text-secondary)]'
                                    }`}
                                >
                                    {step.done ? <Icons.Check size={13} aria-hidden="true" /> : index + 1}
                                </span>
                                <div className="min-w-0">
                                    <div className="text-sm font-medium text-[var(--text-primary)]">{step.title}</div>
                                    <div className="text-xs text-[var(--text-secondary)]">{step.desc}</div>
                                </div>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={step.id === 'project' && !linkedProject}
                                onClick={step.onAction}
                            >
                                {step.actionLabel}
                            </Button>
                        </div>
                    ))}
                </CardContent>
            </Card>

            <div className="grid gap-lg md:grid-cols-2">
                <Card padding="md">
                    <CardHeader>
                        <CardTitle>Work project</CardTitle>
                        <CardDescription>Choose which project holds instructions, files, and internal chats.</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-md">
                        {projectsError ? (
                            <Button variant="outline" size="sm" onClick={onRetryProjects}>Retry loading projects</Button>
                        ) : projectsLoading ? (
                            <PageSkeleton variant="cards" count={2} label="Loading projects" />
                        ) : (
                            <Dropdown
                                disabled={readOnly}
                                size="sm"
                                value={projectId}
                                options={[
                                    { value: '', label: 'No project' },
                                    ...projects.map(item => ({ value: item.id, label: item.name })),
                                ]}
                                onChange={onSelectProject}
                            />
                        )}
                        {linkedProject && (
                            <Button variant="outline" size="sm" onClick={onOpenWork}>Open project in Work</Button>
                        )}
                    </CardContent>
                </Card>

                <Card padding="md">
                    <CardHeader>
                        <CardTitle>Team & operator access</CardTitle>
                        <CardDescription>Manage who can answer handovers, view leads, or edit widget settings.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button variant="outline" size="sm" onClick={onManageOrg}>Manage organization</Button>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
