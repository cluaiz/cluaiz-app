import { useChatStore, type ChatSession } from '../../store/chat/useChatStore';
import { useChatProjectsStore, type ChatProject } from '../../store/chat/useChatProjectsStore';

/** Only checked files accompany messages sent from this conversation. */
export function ProjectChatFiles({ project, session }: { project: ChatProject; session?: ChatSession | null }) {
    const draftIds = useChatProjectsStore(s => s.draftFileIds);
    const selected = session ? session.projectFileIds ?? [] : draftIds;
    if (!project.attachments.length) return null;

    function toggle(id: string, checked: boolean) {
        const next = checked ? [...selected, id] : selected.filter(value => value !== id);
        if (session) useChatStore.getState().updateSession(session.id, prev => ({ ...prev, projectFileIds: next }));
        else useChatProjectsStore.getState().setDraftFileIds(next);
    }

    return (
        <details key={project.id} className="relative mb-2 text-xs text-[var(--text-secondary)]">
            <summary className="w-fit cursor-pointer rounded px-2 py-1 hover:bg-[var(--bg-secondary)]">
                Project files · {project.attachments.filter(file => selected.includes(file.id)).length} selected
            </summary>
            <fieldset className="max-h-40 overflow-y-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2">
                <legend className="sr-only">Files to send with this chat</legend>
                {project.attachments.map(file => (
                    <label key={file.id} className="flex cursor-pointer items-center gap-2 px-2 py-1">
                        <input type="checkbox" checked={selected.includes(file.id)} onChange={e => toggle(file.id, e.target.checked)} />
                        <span className="truncate">{file.name}</span>
                    </label>
                ))}
            </fieldset>
        </details>
    );
}
