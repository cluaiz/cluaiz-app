import { callCep } from '../../api/client/cep';
import { httpsUrl, type SavedPage, type Website } from './record';
import { oneLine } from './skillText';

/** What the form of a website holds; the paths are one per line */
export interface SiteDraft { start: string; sitemap: string; include: string; exclude: string; depth: number; max_pages: number; found: FoundPage[] | null; chosen: string[] }
export interface FoundPage { url: string; title: string; error?: string }
type Json = Record<string, any>;

/** One call of the Web Search tool. The Engine checks the address and the network permission; its text is data */
export const webCall = (fn: 'web_crawl' | 'web_fetch', input: object, signal?: AbortSignal) =>
    callCep<Json>('tools.call', { kind: 'plugin', name: 'web-search', fn, input }, { signal, timeoutMs: 300_000 });

/** The tool's reason with what to do about it */
function reason(answer: Json | null, otherwise: string): string {
    const message = String(answer?.message ?? '');
    if (/redirect/i.test(message)) return 'This address leads to another one. Open it, and use the address you end on.';
    if (/robots\.txt/.test(message)) return 'The robots.txt of the website does not allow reading it.';
    return answer?.http_status ? `The website answered ${Number(answer.http_status)}` : oneLine(message, 200) || otherwise;
}

export const pathsOf = (text: string) => text.split(/[\n,]/).map(item => item.trim()).filter(Boolean);
/** The settings kept in the record */
export const siteOf = (draft: SiteDraft): Omit<Website, 'pages'> => ({ start: httpsUrl(draft.start)!.href, ...(draft.sitemap.trim() && { sitemap: httpsUrl(draft.sitemap)!.href }),
    include: pathsOf(draft.include), exclude: pathsOf(draft.exclude), depth: draft.depth, max_pages: draft.max_pages });

/** The picked pages, not copied yet */
export const pagesOf = (draft: SiteDraft): SavedPage[] => (draft.found ?? []).filter(page => draft.chosen.includes(page.url)).map(({ url, title }) => ({ url, title, file: '' }));

/** Why pages cannot be looked for, or null (the tool checks again: `paths.rs`, `sitemap.rs` of web-search) */
export function siteProblem(draft: SiteDraft): string | null {
    const start = httpsUrl(draft.start), sitemap = draft.sitemap.trim() ? httpsUrl(draft.sitemap) : undefined;
    if (!start) return 'Type an address that starts with https://';
    if (sitemap === null || (sitemap && sitemap.origin !== start.origin)) return 'The sitemap must be an https address of the same website';
    if (sitemap && draft.depth < 1) return 'With a sitemap, follow at least one link';
    for (const list of [pathsOf(draft.include), pathsOf(draft.exclude)]) {
        if (list.length > 32) return 'Use up to 32 paths';
        const wrong = list.find(path => !path.startsWith('/') || path.startsWith('//') || new URL(path, start).pathname !== path);
        if (wrong) return `"${wrong}" is not a path. Write it like /docs`;
    }
    return null;
}

/** Follows the website's own links up to the chosen number of pages, in batches the tool allows. `onFound` gets the list so far */
export async function findPages(draft: SiteDraft, onFound: (pages: FoundPage[]) => void, signal: AbortSignal): Promise<{ pages: FoundPage[]; more: boolean }> {
    const site = siteOf(draft), pages: FoundPage[] = [];
    let continuation: unknown;
    for (;;) {
        const answer = await webCall('web_crawl', { crawl_url: site.start, depth: site.depth, max_pages: Math.min(15, site.max_pages - pages.length), max_chars: 1,
            ...(site.include.length && { include_paths: site.include }), ...(site.exclude.length && { exclude_paths: site.exclude }),
            ...(site.sitemap && { sitemap_url: site.sitemap }), ...(continuation !== undefined && { continuation }) }, signal);
        if (!Array.isArray(answer?.pages)) throw new Error(reason(answer, 'The website gave no pages. Check the address and try again.'));
        for (const page of answer.pages) if (typeof page?.url === 'string' && httpsUrl(page.url) && !pages.some(item => item.url === page.url)) pages.push({ url: page.url,
            title: oneLine(String(page.title ?? ''), 160) || new URL(page.url).pathname, ...(page.status !== 'success' && { error: reason(page, 'Could not be read') }) });
        onFound([...pages]);
        const more = answer.pending > 0;
        if (!more || !answer.pages.length || pages.length >= site.max_pages) return { pages, more };
        continuation = answer.continuation;
    }
}

export type Copy = { same: true } | { content: string; format: 'markdown' | 'text'; refresh?: Record<string, unknown> } | { error: string; wait?: true };
const TOO_LONG = /exceeds the output limit/;

/** Reads one page again: unchanged, its new text, or why not. Markdown first; a page too long for that view as plain text */
export async function readPage(page: SavedPage): Promise<Copy> {
    for (const format of page.format === 'text' ? ['text'] as const : ['markdown', 'text'] as const) {
        const answer = await webCall('web_fetch', { url: page.url, format, max_chars: 50_000, refresh: page.file && page.format === format && page.refresh || {} });
        if (answer?.status === 'not_modified') return { same: true };
        if (answer?.status === 'success' && typeof answer.content === 'string') return answer.content.trim() ? { content: answer.content, format, refresh: answer.refresh } : { error: 'The page has no text to copy' };
        if (answer?.http_status === 429 || answer?.http_status === 503) return { wait: true, error: `The website asks to wait${/^\d+$/.test(answer.retry_after ?? '') ? ` ${answer.retry_after} seconds` : ''}. Refresh again later.` };
        if (!TOO_LONG.test(answer?.message)) return { error: reason(answer, 'The page could not be read') };
    }
    return { error: 'The page is too long to copy. Chats can read its address instead.' };
}
