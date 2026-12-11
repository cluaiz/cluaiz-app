export const PROJECT_MODES = [
    { id: 'code', label: 'Code' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'artifacts', label: 'Artifacts' },
    { id: 'study', label: 'Study' },
] as const;

export type ProjectMode = typeof PROJECT_MODES[number]['id'];

export function projectModeView(mode: ProjectMode): string {
    return `mode:${mode}`;
}

export function modeForWorkView(viewId: string): ProjectMode | undefined {
    return PROJECT_MODES.find(({ id }) => projectModeView(id) === viewId)?.id;
}

export function readProjectModes(value: unknown): ProjectMode[] {
    return Array.isArray(value) ? PROJECT_MODES.filter(({ id }) => value.includes(id)).map(({ id }) => id) : [];
}
