import { useEffect, useState, type ReactNode } from 'react';
import { Card, CardDescription, CardTitle } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Dropdown } from '@cluaiz/ui/select';
import { Tabs } from '@cluaiz/ui/navigation';
import type { EngineProject } from '../../../api/engine/projects/projects.api';
import { projectAgentApi } from '../../../api/engine/fs/projectAgent';
import type { FileKind, SkillMode, Switch, When } from '../../../api/engine/config/agentFiles.types';
import { useAgentFiles } from './agentFiles';

const KINDS: { kind: FileKind; label: string }[] = [
    { kind: 'instructions', label: 'AGENTS.md' }, { kind: 'rules', label: 'Rules' }, { kind: 'skills', label: 'Skills' },
];
const ON_OFF: { id: Switch; label: string }[] = [{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }];
const WHEN: { id: When; label: string }[] = [{ id: 'always', label: 'Every chat' }, { id: 'no_project', label: 'No project' }, { id: 'off', label: 'Off' }];
const MODES: { id: SkillMode; label: string }[] = [{ id: 'auto', label: 'When it fits' }, { id: 'named', label: 'When named' }, { id: 'off', label: 'Off' }];
const FOR_PROJECT: { id: Switch | 'same'; label: string }[] = [{ id: 'same', label: 'Same as above' }, ...ON_OFF];

export const Group = ({ title, text, action, children }: { title: string; text: string; action?: ReactNode; children: ReactNode }) =>
    <Card padding="lg" className="space-y-md">
        <div className="flex flex-wrap items-center justify-between gap-sm">
            <div className="min-w-0"><CardTitle className="text-base">{title}</CardTitle><CardDescription>{text}</CardDescription></div>
            {action}
        </div>
        <div className="divide-y divide-[var(--border-color)]">{children}</div>
    </Card>;

export const Row = ({ label, children }: { label: string; children: ReactNode }) =>
    <div className="flex flex-wrap items-center justify-between gap-sm py-sm">
        <span className="min-w-0 truncate text-sm text-[var(--text-primary)]">{label}</span>{children}
    </div>;

function Choice<T extends string>({ label, value, items, onChange }: { label: string; value: T; items: { id: T; label: string }[]; onChange: (value: T) => void }) {
    return <Row label={label}><Tabs<T> variant="segment" aria-label={label} value={value} items={items} overflow={false}
        onChange={next => { if (next !== value) onChange(next); }} /></Row>;
}

/** Which agent files a chat gets, by place: every choice is saved at once in the Engine's `agent_files.json` */
export function LoadingSettings({ projects, base, file }: { projects: EngineProject[]; base?: string; file?: string }) {
    const { files, error, busy, change } = useAgentFiles();
    const [names, setNames] = useState<string[]>([]);
    const [chosen, setChosen] = useState('');
    const project = projects.find(item => item.id === chosen) ?? projects[0];
    useEffect(() => {
        const controller = new AbortController();
        projectAgentApi.index(controller.signal, base).then(index => setNames(index.skills.map(item => item.name))).catch(() => {});
        return () => controller.abort();
    }, [base]);

    if (!files) return error ? <p role="alert" className="text-base text-[var(--status-error)]">{error}</p> : <PageSkeleton variant="list" count={6} label="Loading automation settings" />;
    // The index leaves out a skill that is off, so the names in the file are added back
    const skills = [...new Set([...names, ...Object.keys(files.skills)])].sort();
    const room = [...new Set([0, 25, 50, 75, 100, files.global.room_pct])].sort((a, b) => a - b);
    return <fieldset disabled={busy} className="max-w-3xl space-y-md">
        {error && <p role="alert" className="text-base text-[var(--status-error)]">{error}</p>}
        <Group title="Global" text="CLUAIZ.md, read before every other file">
            <Choice label="CLUAIZ.md" value={files.global.instructions} items={ON_OFF} onChange={value => void change({ global: { instructions: value } })} />
            <Row label="Room kept for it"><Dropdown size="sm" aria-label="Room kept for CLUAIZ.md" value={String(files.global.room_pct)}
                options={room.map(value => ({ value: String(value), label: `${value}%` }))} onChange={value => void change({ global: { room_pct: Number(value) } })} /></Row>
        </Group>
        <Group title="Personal" text="Your own files: in every chat, or only in chats with no project">
            {KINDS.map(({ kind, label }) => <Choice key={kind} label={label} value={files.personal[kind]} items={WHEN}
                onChange={value => void change({ personal: { [kind]: value } })} />)}
        </Group>
        <Group title="Open project" text="The files of the project a chat is in">
            {KINDS.map(({ kind, label }) => <Choice key={kind} label={label} value={files.project[kind]} items={ON_OFF}
                onChange={value => void change({ project: { [kind]: value } })} />)}
        </Group>
        {project && <Group title="Personal files in one project" text="A project that needs something else than the Personal choices above"
            action={<Dropdown size="sm" aria-label="Project" value={project.id} options={projects.map(item => ({ value: item.id, label: item.name }))} onChange={setChosen} />}>
            {KINDS.map(({ kind, label }) => <Choice key={kind} label={label} value={files.projects[project.id]?.personal?.[kind] ?? 'same'} items={FOR_PROJECT}
                onChange={value => void change({ projects: { [project.id]: { personal: { [kind]: value === 'same' ? null : value } } } })} />)}
        </Group>}
        {skills.length > 0 && <Group title="Skills" text="When the AI may use each skill">
            {skills.map(name => <Choice key={name} label={name} value={files.skills[name] ?? 'auto'} items={MODES}
                onChange={value => void change({ skills: { [name]: value === 'auto' ? null : value } })} />)}
        </Group>}
        {file && <p className="font-mono text-sm text-[var(--text-muted)] break-all">{file}</p>}
    </fieldset>;
}
