import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Icons } from '../../components/animate-ui/icons';
import { useChatProjectsStore, type ChatProject } from '../../store/chat/useChatProjectsStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { CategoryTabButton, LibrarySortButton, SORT_OPTIONS } from '../library/components/LibraryAssetParts';
import type { LibrarySortOption } from '../library/types';
import { ProjectHeader, ProjectHeaderIconButton, ProjectInstructionsCard, useProjectChats } from './ProjectParts';
import { ProjectChatDirectorySlot } from './ProjectChatDirectorySlot';
import { ProjectFilesPanel } from './ProjectFiles';

const chatSortOptions = SORT_OPTIONS.filter(option => option.id !== 'largest');

export function ProjectWorkspacePane({ project, mode }: { project: ChatProject; mode: 'full' | 'split' }) {
    const chats = useProjectChats(project.id);
    const [tab, setTab] = useState<'chats' | 'files'>('chats');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<LibrarySortOption>('newest');
    const [instructionsOpen, setInstructionsOpen] = useState(false);
    const openProject = useChatProjectsStore(s => s.openProject);
    const switchSession = useChatStore(s => s.switchSession);
    function startChat() {
        openProject(project.id, false);
        void switchSession(null);
    }

    return <section aria-label="Project details" className="flex flex-col flex-1 h-full min-w-0 overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <ProjectHeader project={project} compact={mode === 'split'} onInstructions={() => setInstructionsOpen(!instructionsOpen)} actions={<>
            {mode === 'split' && <ProjectHeaderIconButton title="Open project page" onClick={() => {
                openProject(project.id);
                void switchSession(null);
            }}><Icons.FolderOpen className="w-4 h-4" /></ProjectHeaderIconButton>}
            <Button size="sm" onClick={startChat}><Icons.Plus size={14} /> New chat</Button>
        </>} />
        <div className="overflow-y-auto px-4 py-4 sm:px-6 space-y-4">
            {instructionsOpen && <ProjectInstructionsCard project={project} />}
            <div className="flex flex-wrap items-center gap-2">
                <Input wrapperClassName="flex-1 min-w-[140px]" leftIcon={<Icons.Search size={14} />}
                    placeholder={tab === 'chats' ? 'Search project chats…' : 'Search project files…'}
                    value={query} onChange={e => setQuery(e.target.value)} />
                <div className="flex rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-0.5">
                    <CategoryTabButton label="Chats" count={chats.length} icon={Icons.MessageSquare}
                        isActive={tab === 'chats'} onClick={() => { setTab('chats'); setQuery(''); if (sort === 'largest') setSort('newest'); }} />
                    <CategoryTabButton label="Files" count={project.attachments.length} icon={Icons.Folder}
                        isActive={tab === 'files'} onClick={() => { setTab('files'); setQuery(''); }} />
                </div>
                <LibrarySortButton value={sort} onChange={setSort} options={tab === 'chats' ? chatSortOptions : SORT_OPTIONS} />
            </div>
            {tab === 'files' ? <ProjectFilesPanel project={project} query={query} sort={sort} clearSearch={() => setQuery('')} />
                : <ProjectChatDirectorySlot projectId={project.id} query={query} sort={sort} />}
        </div>
    </section>;
}
