import { CepError } from '../../api/client/cep';
import { crawl, read, type Json } from './engine';
import { httpsUrl, siteName, typedUrl, type SavedPage, type Website } from './record';
import { oneLine } from './pageText';

/** What the form of a website holds; the paths are one per line */
export interface SiteDraft { start: string; sitemap: string; include: string; exclude: string; depth: number; max_pages: number; found: FoundPage[] | null; chosen: string[] }
export const NEW_SITE: SiteDraft = { start: '', sitemap: '', include: '', exclude: '', depth: 1, max_pages: 20, found: null, chosen: [] };
export interface FoundPage { url: string; title: string; error?: string;
    /** It has a password field, or asks search engines to leave it out: found, but not ticked */
    aside?: boolean }

/** The tool's reason with what to do about it */
function reason(answer: Json | null, otherwise: string): string {
    const message = String(answer?.message ?? '');
    if (/redirect/i.test(message)) return 'This address leads to another one. Open it, and use the address you end on.';
    if (/could not find|no such host/i.test(message)) return 'This website was not found. Check the address and your internet connection.';
    if (/could not (connect|reach)|timed? ?out|unreachable|refused by/i.test(message)) return 'The website did not answer. Check your internet connection, then try again.';
    if (/robots\.txt/.test(message)) return 'The robots.txt of the website does not allow reading it.';
    return answer?.http_status ? `The website answered ${Number(answer.http_status)}` : oneLine(message, 200) || otherwise;
}

/** Why a website has no page to pick */
const nothing = (first?: Json): string => first?.http_status === 404 || first?.http_status === 410 ? 'There is no page at this address. Check it, or start from the home page.'
    : first?.http_status === 401 || first?.http_status === 403 ? 'The website does not let Cluaiz read this page. Try another address of it.'
    : first ? reason(first, 'No page could be read here.') : 'No pages were found here. Try the home page, or other options.';

export const pathsOf = (text: string) => text.split(/[\n,]/).map(item => item.trim()).filter(Boolean);
/** The settings kept in the record */
export const siteOf = (draft: SiteDraft): Omit<Website, 'pages'> => ({ start: typedUrl(draft.start)!.href, ...(draft.sitemap.trim() && { sitemap: typedUrl(draft.sitemap)!.href }),
    include: pathsOf(draft.include), exclude: pathsOf(draft.exclude), depth: draft.depth, max_pages: draft.max_pages });

const titleParts = (title: string) => title.split(/\s+[|\u2013\u2014\u00b7-]\s+/).map(part => part.trim()).filter(Boolean);
/** A page's title in a list of its own website: without the website's name at its end ("Returns | My Shop") or its start */
export function shortTitle(title: string, site: string): string {
    const parts = titleParts(title), own = site.trim().toLowerCase();
    if (parts.length < 2) return title;
    if (parts[parts.length - 1].toLowerCase() === own) return title.slice(0, title.lastIndexOf(parts[parts.length - 1])).replace(/\s+[|\u2013\u2014\u00b7-]\s+$/, '');
    return parts[0].toLowerCase() === own ? title.slice(title.indexOf(parts[1], parts[0].length)) : title;
}

/** The website's own name: the part most page titles share ("Returns | My Shop"), else the title of the page it starts from, else its host */
export function siteTitle(pages: Pick<FoundPage, 'title' | 'error'>[], start: string): string {
    const titles = pages.filter(page => !page.error).map(page => titleParts(page.title));
    const count = new Map<string, number>();
    for (const parts of titles) if (parts.length > 1) for (const part of new Set(parts)) count.set(part, (count.get(part) ?? 0) + 1);
    const [shared] = [...count].filter(([, times]) => times > 1 && times > titles.length / 2).sort((a, b) => b[1] - a[1]);
    const name = (shared?.[0] ?? titles[0]?.[0] ?? '').replace(/[/\\]+/g, ' ').trim().slice(0, 60).trim();
    return name.startsWith('/') || !name ? siteName(start) : name;
}

/** The picked pages, not copied yet */
export const pagesOf = (draft: SiteDraft): SavedPage[] => (draft.found ?? []).filter(page => draft.chosen.includes(page.url)).map(({ url, title }) => ({ url, title, file: '' }));

/** The path as an address has it, or null when there is no such address: `/\` is read as the start of a host */
const pathIn = (path: string, start: URL) => { try { return new URL(path, start).pathname; } catch { return null; } };

/** Why pages cannot be looked for, or null (the Engine checks again) */
export function siteProblem(draft: SiteDraft): string | null {
    const start = typedUrl(draft.start), sitemap = draft.sitemap.trim() ? typedUrl(draft.sitemap) : undefined;
    if (!start) return 'Type the address of a website, such as https://example.com';
    if (sitemap === null || (sitemap && sitemap.origin !== start.origin)) return 'The sitemap must be an https address of the same website';
    if (sitemap && draft.depth < 1) return 'With a sitemap, follow at least one link';
    for (const list of [pathsOf(draft.include), pathsOf(draft.exclude)]) {
        if (list.length > 32) return 'Use up to 32 paths';
        const wrong = list.find(path => !path.startsWith('/') || path.startsWith('//') || pathIn(path, start) !== path);
        if (wrong) return `"${wrong}" is not a path. Write it like /docs`;
    }
    return null;
}

/** The choices of how many pages to look for */
export const MOST_PAGES = [20, 50, 100];
/** What "Find more pages" starts with: the last search, one step further in links and in pages */
export const furtherSite = ({ start, sitemap, include, exclude, depth, max_pages }: Website): SiteDraft => ({ start, sitemap: sitemap ?? '', include: include.join(', '), exclude: exclude.join(', '),
    depth: depth < 1 ? 1 : 10, max_pages: MOST_PAGES.find(most => most > max_pages) ?? MOST_PAGES[MOST_PAGES.length - 1], found: null, chosen: [] });

/** Follows the website's own links up to the chosen number of pages, in the batches the Engine allows. `onFound` gets the list so far */
export async function findPages(work: string, draft: SiteDraft, onFound: (pages: FoundPage[]) => void, signal: AbortSignal): Promise<{ pages: FoundPage[]; more: boolean }> {
    const site = siteOf(draft), pages: FoundPage[] = [];
    let url = site.start, continuation: unknown;
    for (;;) {
        const answer = await crawl(work, { url, depth: site.depth, max_pages: Math.min(15, site.max_pages - pages.length), max_chars: 1,
            ...(site.include.length && { include_paths: site.include }), ...(site.exclude.length && { exclude_paths: site.exclude }),
            ...(site.sitemap && { sitemap_url: site.sitemap }), ...(continuation !== undefined && { continuation }) }, signal);
        if (!Array.isArray(answer?.pages)) throw new Error(reason(answer, 'The website gave no pages. Check the address and try again.'));
        for (const page of answer.pages) if (typeof page?.url === 'string' && httpsUrl(page.url) && !pages.some(item => item.url === page.url)) pages.push({ url: page.url,
            title: oneLine(String(page.title ?? ''), 160) || new URL(page.url).pathname, ...(page.status !== 'success' && { error: reason(page, 'Could not be read') }), ...((page.sign_in || page.noindex) && { aside: true }) });
        onFound([...pages]);
        const more = Boolean(answer.continuation);
        if (!more || !answer.pages.length || pages.length >= site.max_pages) {
            if (!pages.some(page => !page.error)) throw new Error(nothing(answer.pages[0]));
            return { pages, more };
        }
        // The address the website really answered at
        if (typeof answer.url === 'string' && httpsUrl(answer.url)) url = answer.url;
        continuation = answer.continuation;
    }
}

export type Copy = { same: true } | { content: string; refresh?: Record<string, unknown> } | { error: string; wait?: true; /** What was kept to ask "has it changed?" is of no use: the next time asks for the whole page */ forget?: true };

/** Reads one page again: unchanged, its new text, or why not. What came back last time goes along only when it is of the address asked: the Engine
 * refuses it with another one, and a page that leads elsewhere gives that other address, so such a page is read whole each time */
export async function readPage(work: string, page: SavedPage): Promise<Copy> {
    let answer: Json;
    try { answer = await read(work, { url: page.url, format: 'markdown', max_chars: 200_000, refresh: page.file && page.refresh?.url === page.url ? page.refresh : {} }); }
    catch (refused) {
        // Only this page is refused; anything else is wrong for every page
        if (refused instanceof CepError && refused.code === -32602) return { error: 'The page could not be read. Refresh to try again.', forget: true };
        throw refused;
    }
    if (answer?.status === 'not_modified') return { same: true };
    if (answer?.status === 'success' && typeof answer.content === 'string') return answer.content.trim() ? { content: answer.content, refresh: answer.refresh } : { error: 'The page has no text to copy' };
    if (answer?.http_status === 429 || answer?.http_status === 503) return { wait: true, error: `The website asks to wait${/^\d+$/.test(answer.retry_after ?? '') ? ` ${answer.retry_after} seconds` : ''}. Refresh again later.` };
    if (/output limit/.test(answer?.message)) return { error: 'The page is too long to copy. Chats can read its address instead.' };
    return { error: reason(answer, 'The page could not be read') };
}
