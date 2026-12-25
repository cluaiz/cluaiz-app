import { useMemo, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { SelectableCard } from '@cluaiz/ui/choice';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import type { EngineProject } from '../../../api/engine/projects/projects.api';

export type ProjectWorkArea = 'sources' | 'agent' | 'study' | 'chats';

interface AgentEntry {
    id: string;
    name: string;
    desc: string;
    icon: typeof Icons.FileText;
    trail?: string[];
    file?: string;
    isAutomations?: boolean;
}

const AGENT_ENTRIES: readonly AgentEntry[] = [
    {
        id: 'agents-md',
        name: 'AGENTS.md',
        desc: 'Main instructions file loaded automatically on every chat and message.',
        icon: Icons.FileText,
        file: 'AGENTS.md',
    },
    {
        id: 'rules',
        name: 'rules/',
        desc: 'Always-on or topic rules that control how the AI must behave.',
        icon: Icons.ScrollText,
        trail: ['rules'],
    },
    {
        id: 'skills',
        name: 'skills/',
        desc: 'Reusable task workflows; the AI picks the one that fits.',
        icon: Icons.Sparkles,
        trail: ['skills'],
    },
    {
        id: 'memory',
        name: 'memory/',
        desc: 'Confirmed facts saved from conversations after your approval.',
        icon: Icons.Brain,
        trail: ['memory'],
    },
    {
        id: 'automations',
        name: 'automations/',
        desc: 'Scheduled jobs and triggers for this project (opens Automation).',
        icon: Icons.Workflow,
        isAutomations: true,
    },
];

function shortFolderLabel(project: EngineProject): string {
    const raw = project.path || project.work_dir || project.folder || '';
    const parts = raw.split(/[\\/]+/).filter(Boolean);
    if (parts.length <= 2) return raw || 'Project folder';
    return parts.slice(-2).join(' / ');
}

function StepHeading({ step, title, badge }: { step: number; title: string; badge?: React.ReactNode }) {
    return (
        <div className="flex w-full items-center justify-between gap-sm">
            <div className="flex items-center gap-sm">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-color)] text-2xs font-bold text-[var(--accent-contrast)]">
                    {step}
                </span>
                <CardTitle>{title}</CardTitle>
            </div>
            {badge}
        </div>
    );
}

export function KnowledgePage({
    projects,
    linkedProject,
    projectsLoading,
    projectsError,
    readOnly,
    onRetryProjects,
    onSelectProject,
    onOpenWork,
    onOpenAutomations,
}: {
    projects: EngineProject[];
    linkedProject: EngineProject | undefined;
    projectsLoading: boolean;
    projectsError: boolean;
    readOnly: boolean;
    onRetryProjects: () => void;
    onSelectProject: (projectId: string) => void | Promise<void>;
    onOpenWork: (area?: ProjectWorkArea, trail?: string[], file?: string) => void;
    onOpenAutomations: () => void;
}) {
    const [pickerOpen, setPickerOpen] = useState(false);
    const [draftProjectId, setDraftProjectId] = useState('');
    const [search, setSearch] = useState('');
    const [busy, setBusy] = useState(false);
    const [modalError, setModalError] = useState('');

    const filteredProjects = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return projects;
        return projects.filter(item =>
            item.name.toLowerCase().includes(q) ||
            shortFolderLabel(item).toLowerCase().includes(q),
        );
    }, [projects, search]);

    const openPicker = () => {
        setModalError('');
        setSearch('');
        setDraftProjectId(linkedProject?.id ?? '');
        setPickerOpen(true);
    };

    const handleConfirmConnect = async () => {
        if (!draftProjectId || readOnly || busy) return;
        setBusy(true);
        setModalError('');
        try {
            await onSelectProject(draftProjectId);
            setPickerOpen(false);
        } catch (err) {
            setModalError(err instanceof Error ? err.message : 'Could not connect project.');
        } finally {
            setBusy(false);
        }
    };

    const fullPath = linkedProject
        ? (linkedProject.path || linkedProject.work_dir || linkedProject.folder)
        : '';

    return (
        <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-lg pb-2xl">
            {/* Step 1: Connect a project */}
            <Card padding="md">
                <CardHeader>
                    <StepHeading
                        step={1}
                        title="Connect a project"
                        badge={
                            <Badge tone={linkedProject ? 'success' : 'warning'} size="sm">
                                {linkedProject ? 'Connected' : 'Not connected'}
                            </Badge>
                        }
                    />
                    <CardDescription>
                        Pick one Cluaiz project. Its <code>.agents/</code> folder and <code>sources/</code> folder stay separate inside that project.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {linkedProject ? (
                        <div className="flex flex-wrap items-center justify-between gap-md rounded-lg bg-[var(--bg-primary)] p-md">
                            <div className="flex min-w-[12rem] flex-1 items-center gap-md">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-tertiary)] text-[var(--accent-color)]">
                                    <Icons.Folder size={18} aria-hidden="true" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                                        {linkedProject.name}
                                    </span>
                                    <p className="truncate text-xs text-[var(--text-muted)]" title={fullPath}>
                                        {shortFolderLabel(linkedProject)}
                                    </p>
                                </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-sm">
                                <Button variant="outline" size="sm" onClick={() => onOpenWork()}>
                                    <Icons.ExternalLink size={14} aria-hidden="true" /> Open in Work
                                </Button>
                                <Button size="sm" disabled={readOnly} onClick={openPicker}>
                                    Change project
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-md rounded-lg bg-[var(--bg-primary)] p-md">
                            <div className="flex min-w-[12rem] flex-1 items-center gap-md">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                                    <Icons.Folder size={18} aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                                        No project connected yet
                                    </p>
                                    <p className="text-xs text-[var(--text-secondary)]">
                                        Your current <code>widget.json</code> design is copied automatically when you connect one.
                                    </p>
                                </div>
                            </div>
                            <Button size="sm" disabled={readOnly} onClick={openPicker}>
                                <Icons.Folder size={14} aria-hidden="true" /> Select project
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Step 2: .agents folder (separate section) */}
            <Card padding="md">
                <CardHeader>
                    <StepHeading
                        step={2}
                        title=".agents folder"
                        badge={
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!linkedProject}
                                onClick={() => onOpenWork('agent')}
                            >
                                <Icons.ExternalLink size={13} aria-hidden="true" /> Open .agents
                            </Button>
                        }
                    />
                    <CardDescription>
                        Controls how the AI behaves on every chat and message. Separate from <code>sources/</code>.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-sm">
                    <div className="grid gap-sm sm:grid-cols-2">
                        {AGENT_ENTRIES.map(entry => {
                            const Icon = entry.icon;
                            return (
                                <SelectableCard
                                    key={entry.id}
                                    selected={false}
                                    disabled={!linkedProject}
                                    icon={<Icon size={15} aria-hidden="true" />}
                                    monoTitle
                                    title={entry.name}
                                    description={entry.desc}
                                    onClick={() => {
                                        if (entry.isAutomations) onOpenAutomations();
                                        else onOpenWork('agent', entry.trail, entry.file);
                                    }}
                                >
                                    <span className="mt-xs text-2xs font-medium text-[var(--text-secondary)]">
                                        {linkedProject
                                            ? entry.isAutomations ? 'Open Automation →' : 'Open in Work →'
                                            : 'Connect project first'}
                                    </span>
                                </SelectableCard>
                            );
                        })}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                        Note: the Engine reads <code>AGENTS.md</code>, <code>rules/</code>, <code>skills/</code>, <code>memory/</code>, and <code>automations/</code> inside <code>.agents/</code>. A separate <code>tools/</code> folder is not created in projects yet.
                    </p>
                </CardContent>
            </Card>

            {/* Step 3: Sources folder (separate section) */}
            <Card padding="md">
                <CardHeader>
                    <StepHeading
                        step={3}
                        title="Sources folder"
                        badge={
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={!linkedProject}
                                onClick={() => onOpenWork('sources')}
                            >
                                <Icons.ExternalLink size={13} aria-hidden="true" /> Open Sources
                            </Button>
                        }
                    />
                    <CardDescription>
                        Reference data the AI reads to answer visitor questions. Kept separate from <code>.agents/</code>.
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-sm sm:grid-cols-3">
                    <SelectableCard
                        selected={false}
                        disabled={!linkedProject}
                        icon={<Icons.BookOpen size={15} aria-hidden="true" />}
                        title="Files & docs"
                        description="PDFs, markdown, notes, and product guides."
                        onClick={() => onOpenWork('sources')}
                    >
                        <span className="mt-xs text-2xs font-medium text-[var(--text-secondary)]">
                            {linkedProject ? 'Open in Work →' : 'Connect project first'}
                        </span>
                    </SelectableCard>

                    <div className="flex flex-col gap-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                        <div className="flex items-center justify-between gap-xs">
                            <span className="flex items-center gap-xs text-sm font-semibold text-[var(--text-primary)]">
                                <Icons.Globe size={15} aria-hidden="true" /> Website
                            </span>
                            <Badge tone="neutral" size="sm">Not connected</Badge>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                            Website URL crawling is not wired to the Engine yet.
                        </p>
                    </div>

                    <div className="flex flex-col gap-xs rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-md">
                        <div className="flex items-center justify-between gap-xs">
                            <span className="flex items-center gap-xs text-sm font-semibold text-[var(--text-primary)]">
                                <Icons.Plug size={15} aria-hidden="true" /> API
                            </span>
                            <Badge tone="neutral" size="sm">Not connected</Badge>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                            Live external API sources are not wired to the Engine yet.
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* SDK Dialog: compact height, fixed search with icon, scrolling SelectableCard grid */}
            <Dialog
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                size="lg"
                scrollBody={false}
                className="max-h-[520px]"
                bodyClassName="flex min-h-0 flex-1 flex-col overflow-hidden"
                title="Select a project"
                description="Choose one Cluaiz project to power your widget AI. Your current widget.json design is copied into it."
                icon={<Icons.Folder size={18} aria-hidden="true" />}
                footer={
                    <span className="text-xs text-[var(--text-muted)]">
                        {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'}
                    </span>
                }
                actions={[
                    {
                        label: 'Cancel',
                        variant: 'ghost',
                        onClick: () => setPickerOpen(false),
                    },
                    {
                        label: busy ? 'Connecting…' : 'Connect project',
                        disabled: !draftProjectId || busy || readOnly,
                        onClick: () => void handleConfirmConnect(),
                    },
                ]}
            >
                <div className="flex min-h-0 flex-1 flex-col gap-sm">
                    <div className="shrink-0 space-y-sm">
                        <p className="text-xs text-[var(--text-secondary)]">
                            Pick a website or support project with public docs and notes. Avoid personal folders or repos containing keys or passwords.
                        </p>

                        {modalError && (
                            <p role="alert" className="text-xs font-medium text-[var(--status-error)]">
                                {modalError}
                            </p>
                        )}

                        {projects.length > 0 && (
                            <Input
                                sizeVariant="sm"
                                leftIcon={<Icons.Search size={14} aria-hidden="true" />}
                                clearable
                                onClear={() => setSearch('')}
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search projects…"
                                aria-label="Search projects"
                            />
                        )}
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto pr-xs">
                        {projectsLoading ? (
                            <PageSkeleton variant="cards" count={4} label="Loading projects" />
                        ) : projectsError ? (
                            <EmptyState
                                icon={<Icons.AlertCircle size={20} aria-hidden="true" />}
                                title="Could not load projects"
                                description="Check your Engine connection and try again."
                                action={
                                    <Button variant="outline" size="sm" onClick={onRetryProjects}>
                                        Retry
                                    </Button>
                                }
                            />
                        ) : filteredProjects.length === 0 ? (
                            <EmptyState
                                icon={<Icons.Folder size={20} aria-hidden="true" />}
                                title={projects.length === 0 ? 'No projects found' : 'No matching projects'}
                                description={
                                    projects.length === 0
                                        ? 'Create a project in Work first, then come back to select it here.'
                                        : 'Try a different search term.'
                                }
                            />
                        ) : (
                            <div role="radiogroup" aria-label="Available projects" className="grid gap-sm pb-xs sm:grid-cols-2">
                                {filteredProjects.map(item => {
                                    const isCurrent = item.id === linkedProject?.id;
                                    return (
                                        <SelectableCard
                                            key={item.id}
                                            role="radio"
                                            selected={draftProjectId === item.id}
                                            disabled={busy || readOnly}
                                            icon={<Icons.Folder size={15} aria-hidden="true" />}
                                            title={item.name}
                                            description={shortFolderLabel(item)}
                                            onClick={() => setDraftProjectId(item.id)}
                                        >
                                            {isCurrent && (
                                                <div className="mt-xs">
                                                    <Badge tone="success" size="sm">Connected</Badge>
                                                </div>
                                            )}
                                        </SelectableCard>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </Dialog>
        </div>
    );
}
