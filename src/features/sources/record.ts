import type { ConnectionKind } from '../../api/engine/tools/connections';

/** The record of one source, `source.json` in its folder. The App writes it and the Engine reads it for the chats of the home */
export const FORMAT = 'cluaiz.source/1';
export interface SavedPage {
    url: string; title: string;
    /** The copy under `pages/`; empty until the first copy worked */
    file: string;
    note?: string; chars?: number; error?: string;
    /** When the page was last read without an error (ISO) */
    checked?: string;
    /** What the Engine gave to ask "has it changed?" next time; sent back as it is */
    refresh?: Record<string, unknown>;
}
export interface Website { start: string; sitemap?: string; include: string[]; exclude: string[]; depth: number; max_pages: number; pages: SavedPage[]; refreshed?: string }
export interface Endpoint { name: string; method: string; path: string; note?: string }
export interface ExternalApi {
    base: string; sign_in: 'none' | ConnectionKind; methods: string[]; endpoints: Endpoint[];
    /** The saved connection's reference; the key itself is only in the Engine */
    connection?: string;
}
interface Common { format: typeof FORMAT; id: string; name: string; note: string; created: string }
export type Source = Common & ({ kind: 'website'; website: Website } | { kind: 'api'; api: ExternalApi } | { kind: 'link'; url: string });

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = (value: unknown, fields: string[]) => Array.isArray(value) && value.every(item => object(item) && fields.every(field => typeof item[field] === 'string'));
const texts = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === 'string');

/** A record from disk, or null when it is not one this App can show (a hand edit, a newer format) */
export function parseSource(text: string, id: string): Source | null {
    let value: unknown; try { value = JSON.parse(text); } catch { return null; }
    if (!object(value) || value.format !== FORMAT || typeof value.name !== 'string') return null;
    const { website, api } = value;
    const ok = value.kind === 'link' ? typeof value.url === 'string'
        : value.kind === 'website' ? object(website) && typeof website.start === 'string' && texts(website.include) && texts(website.exclude) && list(website.pages, ['url', 'title', 'file'])
        : value.kind === 'api' && object(api) && typeof api.base === 'string' && typeof api.sign_in === 'string' && texts(api.methods) && list(api.endpoints, ['name', 'method', 'path']);
    return ok ? { note: '', created: '', ...value, id } as Source : null;
}

/** A folder or file name from a text: small letters and digits with dashes, not one Windows keeps for itself, not one in `taken` */
export function slug(text: string, taken: Iterable<string>, fallback: string): string {
    const plain = text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
    const base = !plain || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(plain) ? [plain, fallback].filter(Boolean).join('-') : plain;
    const used = new Set(taken);
    for (let at = 1; ; at++) { const name = at === 1 ? base : `${base}-${at}`; if (!used.has(name)) return name; }
}

/** An `https:` address with no user name, password or fragment, or null */
export function httpsUrl(text: string): URL | null {
    try {
        const url = new URL(text.trim());
        url.hash = '';
        return url.protocol === 'https:' && !url.username && !url.password ? url : null;
    } catch { return null; }
}

/** What a person types as an address: `myshop.com` is taken as https. One written with http stays refused */
export function typedUrl(text: string): URL | null {
    const value = text.trim(), url = httpsUrl(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`);
    return url && /[^.]\.[^.]/.test(url.hostname) ? url : null;
}

/** A first name from an address: its host, or nothing while it is not an address yet */
export const siteName = (address: string) => (typedUrl(address)?.hostname ?? '').replace(/^www\./, '').slice(0, 60);

/** Why a name cannot be used, or null. The Engine finds a source by its name */
export function nameProblem(name: string, taken: string[]): string | null {
    const value = name.trim();
    if (!value) return 'Give it a name';
    if (value.length > 60 || /[/\\\r\n]/.test(value)) return 'Use up to 60 characters, without / or \\';
    if (taken.some(other => other.toLowerCase() === value.toLowerCase())) return `The name "${value}" is already used here. Pick another one`;
    return null;
}
