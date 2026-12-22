import type { FlowNodeRef } from '../../../api/engine/automation';
import type { Preset } from './presets';

/**
 * The "Web and data" nodes: each is a normal `tool` step on one of the registry's tools (cluaiz-tools `plugins/` and
 * `mcp/`), with the tool's own input under `with`. A tool's functions are named `<kind>:<tool>/<function>` in the
 * Engine's catalog (`automation/host/src/catalog.rs`), and that is what `tool:` holds.
 */
export type WebNode = 'http' | 'page' | 'links' | 'crawl' | 'browser' | 'sql' | 'mongo';

const web = (key: string, title: string, description: string, step: Record<string, unknown>): Preset =>
    ({ key: `web:${key}`, title, description, kind: 'tool', steps: [{ id: key, ...step }] });

export const WEB_PRESETS: Preset[] = [
    web('http_request', 'HTTP request', 'Calls an HTTPS API. A POST, PUT, PATCH or DELETE, and any call with a connection or a file, asks for your approval when it runs.',
        { tool: 'plugin:http-request/http_request', with: { method: 'GET', url: '' } }),
    web('read_page', 'Read a web page', 'The text, HTML, Markdown, CSV or JSON of a page, or only the parts a CSS selector picks.',
        { tool: 'plugin:web-search/web_fetch', with: { url: '', format: 'text' } }),
    web('find_links', 'Find links', 'The links, sitemap and feeds a page points to.',
        { tool: 'plugin:web-search/web_discover', with: { discover_url: '' } }),
    web('crawl_site', 'Crawl a site', 'Reads a site page by page from a start address or a sitemap, within the limits you set.',
        { tool: 'plugin:web-search/web_crawl', with: { crawl_url: '', depth: 1, max_pages: 4 } }),
    web('browser', 'Browser', 'Opens a page in a real browser, clicks, types, reads and takes screenshots.',
        { tool: 'mcp:browser/agent_browser_open', with: { url: '' } }),
    web('sql_query', 'SQL query', 'Reads a PostgreSQL or MySQL database. A write asks for your approval when it runs.',
        { tool: 'mcp:sql-database/execute_sql', with: { sql: '' } }),
    web('mongodb', 'MongoDB', 'Finds documents in a collection. An insert asks for your approval when it runs.',
        { tool: 'mcp:mongodb/find', with: { connectionId: 'preconfigured', database: '', collection: '', filter: {} } }),
];

/** Each node's own name, on the canvas and as its node window's title (icons: `webViews.ts`) */
export const WEB_LABELS: Record<WebNode, string> = { http: 'HTTP request', page: 'Read a web page', links: 'Find links', crawl: 'Crawl a site',
    browser: 'Browser', sql: 'SQL query', mongo: 'MongoDB' };

/** Which web node a `tool:` reference is, or null */
export function webNode(ref: unknown): WebNode | null {
    if (typeof ref !== 'string') return null;
    if (ref === 'plugin:http-request/http_request') return 'http';
    if (ref === 'plugin:web-search/web_fetch') return 'page';
    if (ref === 'plugin:web-search/web_discover') return 'links';
    if (ref === 'plugin:web-search/web_crawl') return 'crawl';
    if (ref.startsWith('mcp:browser/')) return 'browser';
    if (ref === 'mcp:sql-database/execute_sql' || ref === 'mcp:sql-database-write/execute_sql') return 'sql';
    if (ref.startsWith('mcp:mongodb/') || ref.startsWith('mcp:mongodb-write/')) return 'mongo';
    return null;
}

/** The tool a reference runs on (`mcp:sql-database-write/execute_sql` -> mcp, sql-database-write) */
export function toolOf(ref: string): { kind: string; name: string } | null {
    const found = /^(plugin|mcp):([^/]+)\//.exec(ref);
    return found ? { kind: found[1], name: found[2] } : null;
}

/** Whether the tool behind a reference is installed and on (`tools`: `<kind>:<id>` from `tools.list`); unknown while it is read */
export const installed = (ref: string, tools: Set<string> | null) => {
    const tool = toolOf(ref);
    return tools === null || (Boolean(tool) && tools.has(`${tool!.kind}:${tool!.name}`));
};

/** Whether the Engine lists this function for automations (`automations.nodes`); an MCP tool does after it has started once */
export const listed = (ref: string, nodes: FlowNodeRef[]) => nodes.some(node => node.ref === ref);

/** The registry tool's title for a reference, for "Install <tool> in Toolkit" */
export function toolTitle(ref: string): string {
    const tool = toolOf(ref);
    const known: Record<string, string> = { 'http-request': 'HTTP Request', 'web-search': 'Web Search', browser: 'Browser', 'sql-database': 'SQL database',
        'sql-database-write': 'SQL database writes', mongodb: 'MongoDB', 'mongodb-write': 'MongoDB inserts' };
    return tool ? known[tool.name] ?? tool.name : ref;
}
