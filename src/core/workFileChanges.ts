const TOOL_FINISHED = 'cluaiz:work-tool-finished';

export function notifyWorkToolFinished(projectId?: string): void {
    if (typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent(TOOL_FINISHED, { detail: projectId }));
    }
}

export function onWorkToolFinished(projectId: string | undefined, refresh: () => void): () => void {
    const handle = (event: Event) => {
        const changedProject = (event as CustomEvent<string | undefined>).detail;
        if (!changedProject || changedProject === projectId) refresh();
    };
    document.addEventListener(TOOL_FINISHED, handle);
    return () => document.removeEventListener(TOOL_FINISHED, handle);
}
