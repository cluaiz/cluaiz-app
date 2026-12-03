import React, { useRef, useState } from 'react';
import { Icons as AnimatedIcons } from '../../../components/animate-ui/icons';
import { Notebook, COVER_THEMES, useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { saveWorkFile } from '../../../store/notebook/workFiles';
import { Button } from '../../../components/ui/Button';
import { NotebookIcon } from './NotebookIcon';
import { FolderGrid, ItemDialog } from './FolderGrid';
import { DiskFolder } from '../disk/DiskFolder';
import { PROJECT_DESCRIPTION_LIMIT } from '../description';
import { updateWorkProject } from '../../../store/notebook/workProjects';
import { toast } from '../../../components/ui/toast';
import { errorText } from '../disk/diskApi';
import { ProjectAgentPage } from './ProjectAgentPage';
import { WorkProjectChats } from './WorkProjectChats';
const { Bot, Edit3 } = AnimatedIcons;

function ProjectDescription({ description, onSave }: { description: string; onSave: (description: string) => Promise<unknown> }) {
    const [isEditingDesc, setIsEditingDesc] = useState(false);
    const [descInput, setDescInput] = useState(description);

    const handleSaveDescription = async () => {
        if (descInput.length > PROJECT_DESCRIPTION_LIMIT) return;
        try { await onSave(descInput.trim()); setIsEditingDesc(false); }
        catch (error) { toast.error(errorText(error)); }
    };

    return (
        <div className="mt-1">
            {isEditingDesc ? (
                <form onSubmit={(event) => { event.preventDefault(); handleSaveDescription(); }}
                    onKeyDown={(event) => { if (event.key === 'Escape') setIsEditingDesc(false); }}>
                    <textarea
                        value={descInput}
                        onChange={(e) => setDescInput(e.target.value)}
                        aria-label="Project description"
                        maxLength={PROJECT_DESCRIPTION_LIMIT}
                        placeholder="Add a description…"
                        rows={1}
                        className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-xs leading-relaxed text-[var(--text-primary)] shadow-none outline-none [field-sizing:content] focus:outline-none focus:ring-0"
                        autoFocus
                    />
                    <div className="mt-2 flex items-center justify-end gap-2">
                        <Button type="button" size="sm" variant="ghost" onClick={() => setIsEditingDesc(false)}>Cancel</Button>
                        <Button type="submit" size="sm" disabled={descInput.length > PROJECT_DESCRIPTION_LIMIT}>Save</Button>
                    </div>
                </form>
            ) : (
                <button type="button"
                    aria-label="Edit project description"
                    onClick={() => { setDescInput(description); setIsEditingDesc(true); }}
                    className="group flex w-full items-start gap-2 text-left cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                    <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">
                        {description || 'Add a description…'}
                    </span>
                    <Edit3 className="w-3.5 h-3.5 opacity-70 text-[var(--accent-color)] shrink-0" />
                </button>
            )}
        </div>
    );
}

/**
 * Inside a project or folder: the header (cover, icon, name) and one list of what is inside,
 * like a folder on disk. There are only folders and pages; a page is either written in the editor or an
 * uploaded document (PDF, Word, text, image), whose bytes are kept in IndexedDB (workFiles.ts).
 */
export const BookWorkspace: React.FC<{ book: Notebook }> = ({ book }) => {
    const { getChildren, setCurrentFolderId, setActivePageId, updateItem, createItem } = useNotebookStore();
    const children = getChildren(book.id);
    const theme = COVER_THEMES[book.coverTheme] || COVER_THEMES.aurora;
    const [agentOpen, setAgentOpen] = useState(false);
    const [chatsOpen, setChatsOpen] = useState(false);
    const [dialog, setDialog] = useState<{ kind: 'folder' | 'page'; item?: Notebook } | null>(null);
    const [uploading, setUploading] = useState(0);
    const fileInput = useRef<HTMLInputElement>(null);

    const open = (item: Notebook) => (item.itemType === 'book' ? setCurrentFolderId(item.id) : setActivePageId(item.id));
    const save = (title: string, icon: string) => {
        if (dialog?.item) { updateItem(dialog.item.id, dialog.item.file ? { title } : { title, icon }); return; }
        const id = createItem({ title, icon, itemType: dialog?.kind === 'folder' ? 'book' : 'page', parentId: book.id });
        if (dialog?.kind === 'page') setActivePageId(id);
    };
    const upload = async (files: FileList | null) => {
        if (!files?.length) return;
        setUploading(files.length);
        for (const file of Array.from(files)) {
            const fileId = `wf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            try {
                await saveWorkFile(fileId, file);
                createItem({ title: file.name.replace(/\.[^.]+$/, ''), itemType: 'page', parentId: book.id, icon: '📄',
                    file: { id: fileId, name: file.name, type: file.type, size: file.size } });
            } catch (error) {
                console.error('[work] upload failed:', error);
            }
            setUploading((left) => left - 1);
        }
        if (fileInput.current) fileInput.current.value = '';
    };

    if (agentOpen) {
        return <ProjectAgentPage projectId={book.id} key={book.agentFolder} path={book.agentFolder} title={book.title} onBack={() => setAgentOpen(false)} />;
    }

    const projectHeader = (
        <div className="relative mb-4 flex min-w-0 items-end gap-4">
            <div className="flex h-16 w-16 shrink-0 translate-y-1 items-end text-[3.3rem] leading-none drop-shadow-xl">
                <NotebookIcon icon={book.icon || '📘'} />
            </div>
            <div className="flex min-w-0 items-center gap-2">
                <h1 className="min-w-0 truncate text-2xl font-bold leading-8 text-[var(--text-primary)] sm:text-3xl">
                    {book.title}
                </h1>
                <span className="shrink-0 rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2.5 py-0.5 text-px-10 font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    {book.parentId === null ? 'Project' : 'Folder'}
                </span>
            </div>
        </div>
    );

    const description = <ProjectDescription description={book.description ?? ''}
        onSave={(value) => updateWorkProject(book.id, { description: value })} />;

    return (
        <div data-work-scroll data-work-project className="flex min-h-0 flex-1 flex-col overflow-clip">
            <div data-work-cover
                style={!book.coverImage ? theme.coverStyle : undefined}
                className="relative h-[clamp(6rem,12vw,9.5rem)] w-full shrink-0 overflow-hidden"
            >
                {book.coverImage && (
                    <>
                        <img
                            src={book.coverImage}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover object-bottom"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                    </>
                )}
                {/* No hard line under the banner: it fades into the page's theme background so the two read as one */}
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-[linear-gradient(to_bottom,transparent_0%,color-mix(in_srgb,var(--bg-primary)_12%,transparent)_30%,color-mix(in_srgb,var(--bg-primary)_40%,transparent)_55%,color-mix(in_srgb,var(--bg-primary)_75%,transparent)_80%,var(--bg-primary)_100%)]" />
                {book.parentId === null && (
                    <div className="absolute right-3 top-3 z-10 flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setChatsOpen(true)}>Chats</Button>
                        <Button size="sm" variant="secondary" onClick={() => setAgentOpen(true)} className="gap-1.5">
                            <Bot size="sm" /> Agent
                        </Button>
                    </div>
                )}
            </div>
            <div className="mx-auto w-full px-3 flex min-h-0 flex-1 flex-col">
                {book.path ? <DiskFolder header={projectHeader} root={book.path} rootName={book.title} description={description} /> : <FolderGrid header={projectHeader} description={description} folder={book} items={children} onOpen={open} uploading={uploading}
                    onRename={(item) => setDialog({ kind: item.itemType === 'book' ? 'folder' : 'page', item })}
                    onNewPage={() => setDialog({ kind: 'page' })} onNewFolder={() => setDialog({ kind: 'folder' })} onUpload={() => fileInput.current?.click()} />}
            </div>

                    <input ref={fileInput} type="file" multiple hidden onChange={(e) => void upload(e.target.files)}
                        accept=".pdf,.doc,.docx,.txt,.md,.csv,.json,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,image/*" />
            <ItemDialog value={dialog} onClose={() => setDialog(null)} onSave={save} />
            {chatsOpen && <WorkProjectChats projectId={book.id} onClose={() => setChatsOpen(false)} />}
        </div>
    );
};
