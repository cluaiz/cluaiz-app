import { create } from 'zustand';
import { toolProblem } from '../../api/engine/tools/httpRequest';
import { joinPath, removePath, writeText } from '../notebook/disk/diskApi';
import { readPage } from './crawl';
import { changeSource, sourceFolder } from './disk';
import { slug, type SavedPage, type Source } from './record';
import { pageText } from './skillText';

export type Site = Extract<Source, { kind: 'website' }>;
/** A refresh goes on when its page is left, so it is kept here by the source's folder */
interface Progress { running: boolean; done: number; total: number; problem?: string }
export const useRefresh = create<{ byFolder: Record<string, Progress> }>(() => ({ byFolder: {} }));
const put = (key: string, part: Partial<Progress>) => useRefresh.setState(({ byFolder }) => ({ byFolder: { ...byFolder, [key]: { ...byFolder[key], ...part } } }));
export const stopRefresh = (key: string) => put(key, { running: false });

/** Reads the pages one after another. A page that fails keeps its old copy and says why; a page removed meanwhile stays removed */
export async function refreshSite(base: string, source: Site, pages: SavedPage[] = source.website.pages): Promise<void> {
    const key = sourceFolder(base, source.id);
    if (useRefresh.getState().byFolder[key]?.running) return;
    put(key, { running: true, done: 0, total: pages.length, problem: undefined });
    const files = source.website.pages.map(page => page.file.replace(/\.md$/, ''));
    let problem: string | undefined;
    try {
        for (const [at, page] of pages.entries()) {
            const copy = await readPage(page), checked = new Date().toISOString();
            let part: Partial<SavedPage>;
            if ('error' in copy) part = { error: copy.error };
            else if ('same' in copy) part = { error: undefined, checked };
            else {
                const file = page.file || `${slug(page.title, files, 'page')}.md`;
                files.push(file.replace(/\.md$/, ''));
                await writeText(joinPath(key, 'pages', file), pageText(page, copy.content, checked));
                part = { error: undefined, checked, file, chars: copy.content.length, format: copy.format, refresh: copy.refresh };
            }
            const now = await changeSource(base, source, record => ({ ...record, website: { ...record.website, refreshed: checked, pages: record.website.pages.map(item => item.url === page.url ? { ...item, ...part } : item) } }));
            if (part.file && !now.website.pages.some(item => item.url === page.url)) await removePath(joinPath(key, 'pages', part.file));
            put(key, { done: at + 1 });
            if ('error' in copy && copy.wait) { problem = copy.error; break; }
            if (!useRefresh.getState().byFolder[key].running) break;
        }
    } catch (error) { problem = toolProblem(error, 'Web Search'); }
    put(key, { running: false, problem });
}
