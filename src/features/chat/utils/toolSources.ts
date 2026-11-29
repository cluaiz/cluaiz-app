/**
 * Web pages a tool call returned (web search, deep research, page fetch), read from the calls' JSON results.
 *
 * Any object in a result that has an http(s) `url` counts as one source; its `title` (or `name`) and
 * `snippet` (or `description` / `content`), `image` and `favicon` are kept when present. This works for any tool that returns links
 * in that common shape, so no tool name is listed here. A result cut short (not whole JSON) still gives the
 * links written in it completely.
 */
export interface ToolSource {
    url: string;
    title: string;
    snippet?: string;
    domain: string;
    /** Page banner (og:image) when the tool gives one */
    image?: string;
    /** Site logo when the tool gives one; otherwise the card loads the site's own /favicon.ico */
    favicon?: string;
}

const MAX_SOURCES = 12;

function pick(value: Record<string, unknown>, keys: string[]): string | undefined {
    for (const key of keys) {
        const found = value[key];
        if (typeof found === 'string' && found.trim()) return found.trim();
    }
    return undefined;
}

/** Only http(s) links are used as image sources */
const httpUrl = (value?: string) => (value && /^https?:\/\//i.test(value) ? value : undefined);

function collect(value: unknown, into: Map<string, ToolSource>, depth = 0): void {
    if (into.size >= MAX_SOURCES || depth > 6 || value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
        for (const item of value) collect(item, into, depth + 1);
        return;
    }
    const record = value as Record<string, unknown>;
    const url = pick(record, ['url', 'link', 'href']);
    if (url && /^https?:\/\//i.test(url) && !into.has(url)) {
        let domain = url;
        try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch { /* keep the url */ }
        into.set(url, {
            url,
            domain,
            title: pick(record, ['title', 'name']) ?? domain,
            snippet: pick(record, ['snippet', 'description', 'content']),
            image: httpUrl(pick(record, ['image', 'thumbnail', 'og_image', 'banner'])),
            favicon: httpUrl(pick(record, ['favicon', 'icon', 'logo'])),
        });
    }
    for (const child of Object.values(record)) collect(child, into, depth + 1);
}

/** The sources of a message's tool calls, in result order, without duplicates */
export function extractToolSources(toolCalls: { result?: string; status?: string }[] | undefined): ToolSource[] {
    const sources = new Map<string, ToolSource>();
    for (const call of toolCalls ?? []) {
        if (!call.result || call.status === 'failed') continue;
        try {
            collect(JSON.parse(call.result), sources);
        } catch {
            // Not whole JSON (for example cut at a size limit): read the "url" fields that are complete
            for (const match of call.result.matchAll(/"url"\s*:\s*"(https?:\/\/[^"\s]+)"/g)) {
                if (sources.size >= MAX_SOURCES) break;
                const before = call.result.slice(Math.max(0, (match.index ?? 0) - 400), match.index);
                const title = [...before.matchAll(/"(?:title|name)"\s*:\s*"([^"]+)"/g)].pop()?.[1];
                collect({ url: match[1], title }, sources);
            }
        }
    }
    return [...sources.values()];
}
