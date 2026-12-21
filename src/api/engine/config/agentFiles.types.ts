export type Switch = 'on' | 'off';
export type When = 'always' | 'no_project' | 'off';
export type SkillMode = 'auto' | 'named' | 'off';
export type FileKind = 'instructions' | 'rules' | 'skills';

/** The Engine's `config/agent_files.json`: which agent files a chat gets (`engine/core/src/agent_files.rs`) */
export interface AgentFilesConfig {
    global: { instructions: Switch; room_pct: number };
    personal: Record<FileKind, When>;
    project: Record<FileKind, Switch>;
    skills: Record<string, SkillMode>;
    projects: Record<string, { personal?: Partial<Record<FileKind, Switch | null>>; skills?: Record<string, SkillMode> }>;
}
