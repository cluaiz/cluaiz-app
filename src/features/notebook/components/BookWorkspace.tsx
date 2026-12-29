import React, { useRef, useState } from 'react';
import * as NotebookIcons from '../icons';
import { Notebook, COVER_THEMES, useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { saveWorkFile } from '../../../store/notebook/workFiles';
import { Button } from '@cluaiz/ui/button';
import { TextArea } from '@cluaiz/ui/input';
import { NotebookIcon } from './NotebookIcon';
import { WorkspacePicker } from './WorkspaceParts';
import { openWorkRoute, type WorkRoute } from '../workNavigation';
import { FolderGrid, ItemDialog } from './FolderGrid';
import { DiskFolder } from '../disk/DiskFolder';
import { extOf, type DiskEntry } from '../disk/diskApi';
import { PROJECT_DESCRIPTION_LIMIT } from '../description';
import { updateWorkProject } from '../../../store/notebook/workProjects';
import { toast } from '@cluaiz/ui/feedback';
import { errorText } from '../disk/diskApi';
import { AgentsPage } from '../agents/AgentsPage';
import { HomeArtifacts } from '../../library/components/ArtifactsPage';
import { CheckSquare } from '@cluaiz/ui/icon/lucide';
import { HomeTasks } from '../../tasks';
import { useArtifactsOffered } from '../../../store/library/useArtifactItems';
import { SourcesPage } from '../../sources/SourcesPage';
import { addSourceMenu } from '../../sources/addSourceMenu';
import { routeIn } from '../agentsFolder';
import { homeTiles } from '../homeTiles';
import { WorkProjectChatContent } from './WorkProjectChats';
import { useSidebarPanel } from '../../../components/layout/useSidebarPanel';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { StorageRulePanel } from '../../settings/ChatStorageSettings';
import { useProfileAccess } from '../../profile/ProfileAccessState';
import { isEngineOwner } from '../../../api/engine/profile/profile.api';
import { Dialog } from '@cluaiz/ui/overlay';
const { Bot, Edit3, MessageSquare } = NotebookIcons;

/** What Study is for: a note or a PDF */
const isStudyMaterial = (entry: DiskEntry) => !entry.isFolder && ['md', 'txt', 'pdf'].includes(extOf(entry.name));

function ProjectDescription({ description, onSave }: { description: string; onSave: (description: string) => Promise<unknown> }) {
    const [isEditingDesc, setIsEditingDesc] = useState(false);
    const [descInput, setDescInput] = useState(description);

    const handleSaveDescription = async () => {
        if (descInput.length > PROJECT_DESCRIPTION_LIMIT) return;
        try { await onSave(descInput.trim()); setIsEditingDesc(false); }
        catch (error) { toast.error(errorText(error)); }
    };

    return (
        <div className="mt-xs">
            {isEditingDesc ? (
                <form onSubmit={(event) => { event.preventDefault(); handleSaveDescription(); }}
                    onKeyDown={(event) => { if (event.key === 'Escape') setIsEditingDesc(false); }}>
                    <TextArea variant="bare"
                        value={descInput}
                        onChange={(e) => setDescInput(e.target.value)}
                        aria-label="Project description"
                        maxLength={PROJECT_DESCRIPTION_LIMIT}
                        placeholder="Add a description…"
                        rows={1}
                        className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-sm leading-relaxed text-[var(--text-primary)] shadow-none outline-none [field-sizing:content] focus:outline-none focus:ring-0"
                        autoFocus
                    />
                    <div className="mt-sm flex items-center justify-end gap-sm">
                        <Button type="button" size="sm" variant="ghost" onClick={() => setIsEditingDesc(false)}>Cancel</Button>
                        <Button type="submit" size="sm" disabled={descInput.length > PROJECT_DESCRIPTION_LIMIT}>Save</Button>
                    </div>
                </form>
            ) : (
                <Button variant="bare" type="button"
                    aria-label="Edit project description"
                    onClick={() => { setDescInput(description); setIsEditingDesc(true); }}
                    className="group flex w-full items-start gap-sm text-left cursor-pointer text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                    <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed">
                        {description || 'Add a description…'}
                    </span>
                    <Edit3 className="w-3.5 h-3.5 opacity-70 text-[var(--accent-color)] shrink-0" />
                </Button>
            )}
        </div>
    );
}

/**
 * Inside a project or folder: the header (cover, icon, name) and one list of what is inside,
 * like a folder on disk. There are only folders and pages; a page is either written in the editor or an
 * uploaded document (PDF, Word, text, image), whose bytes are kept in IndexedDB (workFiles.ts).
 */
export const BookWorkspace: React.FC<{ book: Notebook; route: WorkRoute }> = ({ book, route: asked }) => {
    const route = routeIn(book.path, asked);
    const { viewport, setCollapsed } = useSidebarPanel();
    const { getChildren, setCurrentFolderId, setActivePageId, updateItem, createItem } = useNotebookStore();
    const children = getChildren(book.id);
    const theme = COVER_THEMES[book.coverTheme] || COVER_THEMES.aurora;
    const [dialog, setDialog] = useState<{ kind: 'folder' | 'page'; item?: Notebook } | null>(null);
    const [storageOpen, setStorageOpen] = useState(false);
    const canManageStorage = useProfileAccess(state => isEngineOwner(state.identity?.user.id));
    const [uploading, setUploading] = useState(0);
    const artifacts = useArtifactsOffered();
    const fileInput = useRef<HTMLInputElement>(null);
    /** The project folder that has something to study, as last read */
    const [studyRoot, setStudyRoot] = useState<string>();

    // The project's own folder in the Cluaiz workspace holds its `.agents/` and `sources/` (for a linked project it is not the linked folder)
    const base = book.agentFolder ?? book.path;
    const home = base ? { base, work: book.path ?? base, projectId: book.id, name: book.title } : undefined;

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

    const goToProject = () => openWorkRoute({ viewId: route.viewId, projectId: book.id });
    /** Back from the project's root: to the folder it sits in, or to the project list */
    const goBack = () => openWorkRoute(book.parentId ? { viewId: route.viewId, projectId: book.parentId } : { viewId: route.viewId });
    const openAgent = () => openWorkRoute({ viewId: route.viewId, projectId: book.id, area: 'agent' });
    if (route.invalidPath) {
        return <div role="status" className="space-y-md p-lg text-base">
            <p>This project link contains an invalid path.</p>
            <Button size="sm" onClick={goToProject}>Back to project</Button>
        </div>;
    }
    if (route.area === 'agent') {
        return <AgentsPage key={base} base={base} title={book.title} projectId={book.id} route={route} onBack={goToProject}
            sizesFrom={book.path ?? base} />;
    }
    if (route.area === 'sources' && home) return <SourcesPage key={home.base} home={home} route={route} onBack={goToProject} />;
    if (route.area === 'artifacts') return <HomeArtifacts key={book.id} name={book.title} route={route} onBack={goToProject} />;
    if (route.area === 'tasks') return <HomeTasks key={book.id} name={book.title} route={route} onBack={goToProject} />;
    if (route.area === 'chats' && route.chatId !== undefined) {
        return <WorkProjectChatContent key={book.id} projectId={book.id} chatId={route.chatId}
            root={book.path} base={base} projectName={book.title} route={route} />;
    }

    const projectHeader = (
        <div className="relative mb-lg flex min-w-0 items-end gap-lg">
            <div className="flex h-16 w-16 shrink-0 translate-y-1 items-end text-[3.3rem] leading-none drop-shadow-xl">
                <NotebookIcon icon={book.icon || '📘'} />
            </div>
            <div className="flex min-w-0 items-center gap-sm">
                <h1 className="min-w-0 truncate text-3xl font-bold leading-8 text-[var(--text-primary)] sm:text-4xl">
                    {book.title}
                </h1>
                <WorkspacePicker value={book.parentId === null ? book.workspaceId : undefined}
                    fallback={book.parentId === null ? 'Project' : 'Folder'} />
            </div>
        </div>
    );

    const description = <ProjectDescription description={book.description ?? ''}
        onSave={(value) => updateWorkProject(book.id, { description: value })} />;
    const studying = route.area === 'study' && Boolean(book.path);
    const showCover = book.parentId === null && route.trail.length === 0 && !route.file;

    return (
        <div data-work-scroll data-work-project data-work-file-open={route.file ? '' : undefined} className="flex min-h-0 flex-1 flex-col overflow-clip">
            {showCover && (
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
                    <div className="absolute inset-x-3 top-3 z-sticky flex flex-wrap justify-end gap-sm max-sm:gap-xs max-sm:[&_button>*]:hidden">
                        {(studying || (book.path && studyRoot === book.path)) && <Button size="sm" variant="secondary"
                            onClick={() => openWorkRoute({ ...route, area: studying ? undefined : 'study' })}>
                            {studying ? 'All files' : 'Study'}
                        </Button>}
                        <Button size="sm" variant="secondary" className="gap-1.5" aria-pressed={route.area === 'chats'} onClick={() => {
                            openWorkRoute({ ...route, area: 'chats' });
                            setCollapsed(false);
                            if (viewport === 'phone') useLayoutStore.getState().setMobilePane('list');
                        }}><MessageSquare size="sm" aria-hidden="true" /> Chats</Button>
                        <Button size="sm" variant="secondary" className="gap-1.5" onClick={() => openWorkRoute({ viewId: route.viewId, projectId: book.id, area: 'tasks' })}><CheckSquare size={14} aria-hidden="true" /> Tasks</Button>
                        <Button size="sm" variant="secondary" onClick={openAgent} className="gap-1.5">
                            <Bot size="sm" /> Agent
                        </Button>
                        {canManageStorage && <Button size="sm" variant="secondary" onClick={() => setStorageOpen(true)}>Storage</Button>}
                    </div>
                </div>
            )}
            <div className="mx-auto w-full px-md flex min-h-0 flex-1 flex-col">
                {book.path ? <DiskFolder header={projectHeader} root={book.path} rootName={book.title} description={description} route={route} study={studying} onBack={goBack}
                    onRootRead={(entries) => setStudyRoot(entries.some(isStudyMaterial) ? book.path : undefined)}
                    fixed={home && homeTiles(home.base, book.title, route, book.path, artifacts)} creators={home && addSourceMenu(route, undefined, book.path)} /> : <FolderGrid header={projectHeader} description={description} folder={book} items={children} onOpen={open} uploading={uploading}
                    onRename={(item) => setDialog({ kind: item.itemType === 'book' ? 'folder' : 'page', item })}
                    onNewPage={() => setDialog({ kind: 'page' })} onNewFolder={() => setDialog({ kind: 'folder' })} onUpload={() => fileInput.current?.click()} />}
            </div>

                    <input ref={fileInput} type="file" multiple hidden onChange={(e) => void upload(e.target.files)}
                        accept=".pdf,.doc,.docx,.txt,.md,.csv,.json,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,image/*" />
            <ItemDialog value={dialog} onClose={() => setDialog(null)} onSave={save} />
            {canManageStorage && storageOpen && <Dialog open onOpenChange={setStorageOpen} size="md" title="Project storage">
                <StorageRulePanel level="project" id={book.id} />
            </Dialog>}
        </div>
    );
};
