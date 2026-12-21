import type { EngineProject } from '../../../api/engine/projects/projects.api';
import { Group, LoadingSettings, Row } from './LoadingSettings';

const day = (time: string) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const Value = ({ children, title }: { children: string; title?: string }) =>
    <span className="min-w-0 truncate text-sm text-[var(--text-secondary)]" title={title ?? children}>{children}</span>;

/**
 * A home's settings: for a project, its record in the Engine (`.agents/project.json`, shown as fields, never as a
 * file), then which agent files its chats get (`agent_files.json`, as choices).
 */
export function HomeSettings({ project, projects, base, file }: { project?: EngineProject; projects: EngineProject[]; base?: string; file?: string }) {
    return <div className="max-w-3xl space-y-md">
        {project && <Group title="Project" text="Kept by the Engine for this project">
            <Row label="Name"><Value>{project.name}</Value></Row>
            <Row label="Folder"><Value>{project.work_dir}</Value></Row>
            <Row label="Kind"><Value>{project.kind === 'linked' ? 'A folder imported from elsewhere' : 'Made in Cluaiz'}</Value></Row>
            {project.kind === 'linked' && <Row label="Automations kept in"><Value>{project.folder}</Value></Row>}
            <Row label="Added"><Value>{day(project.created)}</Value></Row>
        </Group>}
        <LoadingSettings projects={project ? [project] : projects} base={base} file={file} />
    </div>;
}
