import { create } from 'zustand';
import { joinPath, removePath, writeText } from '../notebook/disk/diskApi';
import { readPage } from './crawl';
import { callProblem } from './engine';
import { changeSource, orNone, sourceFolder, timesRemoved } from './disk';
import type { Home } from './kinds';
import { slug, type SavedPage, type Source } from './record';
import { pageText } from './pageText';

export type Site = Extract<Source, { kind: 'website' }>;
/** A refresh goes on when its page is left, so it is kept here by the source's folder */
interface Progress { running: boolean; stopping?: boolean; done: number; total: number; problem?: string; /** The pages of this refresh, in turn */ todo: SavedPage[]; /** Which website of this name it is for: see `timesRemoved` */ life: number }
export const useRefresh = create<{ byFolder: Record<string, Progress> }>(() => ({ byFolder: {} }));
const put = (key: string, part: Partial<Progress>) => useRefresh.setState(({ byFolder }) => ({ byFolder: { ...byFolder, [key]: { ...byFolder[key], ...part } } }));
/** Ends after the page being read now; until then it still counts as running */
export const stopRefresh = (key: string) => put(key, { stopping: true });

/** Takes a page out of its website, with its copy */
export const removePage = (base: string, source: Site, { url }: SavedPage): Promise<Site> => changeSource(base, source, async now => {
    const file = now.website.pages.find(item => item.url === url)?.file;
    if (file) await orNone(removePath(joinPath(sourceFolder(base, source), 'pages', file)), undefined);
    return { ...now, website: { ...now.website, pages: now.website.pages.filter(item => item.url !== url) } };
});

/** The pages picked but not read yet */
export const unread = (source: Site) => source.website.pages.filter(page => !page.file && !page.error);

/** Reads the pages one after another. A page that fails keeps its old copy and says why; a page removed meanwhile stays removed.
 * Asked while it runs, it takes the pages it does not have yet along; when it is stopping, it goes on after the page being read with the pages asked now only. It ends when its website is deleted, and one added again under the same name starts its own */
export async function refreshSite({ base, work }: Pick<Home, 'base' | 'work'>, source: Site, pages: SavedPage[] = source.website.pages): Promise<void> {
    const key = sourceFolder(base, source), life = timesRemoved(key), at = () => useRefresh.getState().byFolder[key], gone = () => timesRemoved(key) !== life;
    const running = at();
    if (running?.running && running.life === life) {
        // The page being read and those after it; one read already is here again only when it was removed and added again
        const ahead = running.todo.slice(running.done);
        // The very same pages asked again do not take a stop back
        if (pages.every(page => ahead.includes(page))) return;
        // A page removed and added again is taken as it is now: its copy is gone
        const kept = (running.stopping ? ahead.slice(0, 1) : ahead).map(item => pages.find(page => page.url === item.url) ?? item);
        const todo = [...running.todo.slice(0, running.done), ...kept, ...pages.filter(page => !kept.includes(page))];
        put(key, { stopping: false, todo, total: todo.length });
        return;
    }
    put(key, { running: true, stopping: false, life, todo: pages, done: 0, total: pages.length, problem: undefined });
    let problem: string | undefined;
    try {
        for (let done = 0; done < at().todo.length && !at().stopping;) {
            const page = at().todo[done], copy = await readPage(work, page), checked = new Date().toISOString();
            let bare = undefined as SavedPage | undefined;
            if (gone()) return;
            await changeSource(base, source, async now => {
                const own = now.website.pages.find(item => item.url === page.url);
                if (gone() || !own) return now;
                // Added again while it was read, so the copy that did not change is gone
                if ('same' in copy && page.file && !own.file) { bare = own; return now; }
                const file = own.file || `${slug(own.title, now.website.pages.map(item => item.file.replace(/\.md$/, '')), 'page')}.md`;
                if ('content' in copy) await writeText(joinPath(key, 'pages', file), pageText(own, copy.content, checked));
                const part: Partial<SavedPage> = 'error' in copy ? { error: copy.error, ...(copy.forget && { refresh: undefined }) }
                    : 'same' in copy ? { error: undefined, checked } : { error: undefined, checked, file, chars: copy.content.length, refresh: copy.refresh };
                return { ...now, website: { ...now.website, refreshed: checked, pages: now.website.pages.map(item => item === own ? { ...own, ...part } : item) } };
            });
            if (gone()) return;
            if (bare) { put(key, { todo: at().todo.map((item, index) => index === done ? bare! : item) }); continue; }
            put(key, { done: ++done });
            if ('error' in copy && copy.wait) { problem = copy.error; break; }
        }
    } catch (error) { problem = callProblem(error); }
    finally { if (at().life === life) put(key, { running: false, problem: gone() ? undefined : problem }); }
}
