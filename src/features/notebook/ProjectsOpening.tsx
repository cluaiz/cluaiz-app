import { Input } from '@cluaiz/ui/input';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { LibraryOpening } from '../library/components/LibraryOpening';
import { FolderOpen, Search } from './icons';
import { artifactOfView, PERSONAL_VIEW, useWorkRoute } from './workNavigation';

/** Projects while its code is loaded for the first time: the frame of the list. Inside a project nothing is drawn yet, since no other page may show in its place. */
export function ProjectsOpening() {
    const { viewId, projectId } = useWorkRoute();
    if (projectId || viewId === PERSONAL_VIEW) return <div role="status" aria-label="Opening" aria-busy="true" className="h-full w-full bg-[var(--bg-primary)]" />;
    if (artifactOfView(viewId) !== undefined) return <LibraryOpening made />;
    return <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-primary)] font-sans text-[var(--text-primary)]">
        <header className="flex h-14 flex-none items-center justify-between gap-lg border-b border-[var(--border-color)] px-lg sm:px-xl">
            <span className="hidden items-center gap-1.5 text-base font-bold sm:flex"><FolderOpen className="text-[var(--accent-color)]" />Projects</span>
            <div className="min-w-0 max-w-[18rem] flex-1"><Input readOnly value="" placeholder="Search projects..." leftIcon={<Search size="sm" />} /></div>
        </header>
        <div className="mx-auto w-full max-w-7xl flex-1 overflow-hidden p-lg sm:p-xl"><PageSkeleton variant="cards" count={4} label="Loading projects" /></div>
    </div>;
}
