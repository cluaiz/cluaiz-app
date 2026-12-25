/** Pages, drawings and documents that a model writes as an ordinary code block, and the frame that runs them. */

export type ArtifactKind = 'page' | 'drawing' | 'document';
export interface ChatArtifact {
    kind: ArtifactKind;
    title: string;
    /** Name for the saved file */
    file: string;
    lines: number;
    text: string;
}

/** Shorter than this, a page or a document is an example to read, not a thing to open */
const LONG = 15;
const PAGE = ['<!doctype html', '<html'], DRAWING = '<svg';
const NAMES: Record<ArtifactKind, [title: string, extension: string]> = { page: ['Page', 'html'], drawing: ['Drawing', 'svg'], document: ['Document', 'md'] };
const LANGUAGES: Partial<Record<string, ArtifactKind[]>> = {
    html: ['page', 'drawing'], htm: ['page', 'drawing'], svg: ['drawing'], xml: ['drawing'], markdown: ['document'], md: ['document'],
};

/** Languages whose blocks can be an artifact; every other block needs no look at its text */
export const mayBeArtifact = (language: string): boolean => Object.prototype.hasOwnProperty.call(LANGUAGES, language.toLowerCase());

const plain = (text: string) => text.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, name: string) =>
    ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[name]!).replace(/\s+/g, ' ').trim();

function kindOf(kinds: ArtifactKind[], text: string): ArtifactKind | 'unknown' | null {
    const start = text.slice(0, 2000).replace(/^\s*(?:(?:<!--[\s\S]*?-->|<\?xml[^>]*>)\s*)*/, '').slice(0, 40).toLowerCase();
    const begins = (words: string) => start.startsWith(words) ? true : words.startsWith(start) ? 'unknown' : false;
    let unknown = false;
    for (const kind of kinds) {
        for (const words of kind === 'page' ? PAGE : [kind === 'drawing' ? DRAWING : '# ']) {
            const found = begins(words);
            if (found === true) return kind;
            unknown ||= found === 'unknown';
        }
    }
    return unknown ? 'unknown' : null;
}

const linesOf = (text: string) => text.trimEnd().split('\n').length;

/** The artifact a block is. `unknown`: its first words are still missing. Null: plain code.
 *  While it is `writing`, a page counts as one from its first line; when it is complete it must be long enough. */
export function readArtifact(language: string, text: string, writing = false): ChatArtifact | 'unknown' | null {
    const kind = kindOf(mayBeArtifact(language) ? LANGUAGES[language.toLowerCase()]! : [], text);
    if (!kind || kind === 'unknown') return kind;
    const lines = linesOf(text);
    if (kind !== 'drawing' && lines < LONG && !(kind === 'page' && text.length > 1500)) {
        if (!writing) return null;
        if (kind === 'document') return 'unknown';
    }
    const named = kind === 'document' ? /^\s*#\s+(.+)/.exec(text) : /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text) ?? (kind === 'page' ? /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(text) : null);
    const [name, extension] = NAMES[kind];
    const title = plain(named?.[1] ?? '').replace(/[*_`]/g, '').slice(0, 80) || name;
    const file = title.replace(/[\\/:*?"<>|\s.]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || name.toLowerCase();
    return { kind, title, file: `${file}.${extension}`, lines, text };
}

/** The newer text of an artifact that was opened: it stays one, also when its text ends too short to become one. */
export function laterArtifact(language: string, text: string, held: ChatArtifact | null): ChatArtifact | 'unknown' | null {
    const read = readArtifact(language, text, true);
    return held && (!read || read === 'unknown') ? { ...held, text, lines: linesOf(text) } : read;
}

/** The same check as `is_host` in `app/src-tauri/src/features/page_frame/mod.rs`; both are tested with its `hosts.json`. */
export const isHost = (name: string): boolean => name.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name)
    && !/\.(?:local|localhost|internal|lan|home)$/.test(name);

/** Hosts a page wants files from: names over https on its own port, no numbers and no names of a home network. A public name
 *  can still point to this computer; no list knows them all, so the user reads the names before anything loads. */
export function internetHosts(text: string): string[] {
    const hosts = new Set<string>();
    for (const [, host] of text.matchAll(/(?:\bsrc\s*=\s*|<link\b[^>]*\bhref\s*=\s*|url\(\s*|@import\s+)["']?(?:https:)?\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?=[/"'?#)\s>])/gi)) hosts.add(host.toLowerCase());
    // The style sheet of this one names its files on another host
    if (hosts.has('fonts.googleapis.com')) hosts.add('fonts.gstatic.com');
    return [...hosts].filter(isHost).slice(0, 12);
}

/** A page without an origin has no storage and reading it is an error; this one lives as long as the page is open */
const STORAGE = `<script>for(const k of['localStorage','sessionStorage']){const m=new Map;Object.defineProperty(window,k,{value:{getItem:n=>m.get(String(n))??null,setItem(n,v){m.set(String(n),String(v))},removeItem(n){m.delete(String(n))},clear(){m.clear()},key:i=>[...m.keys()][i]??null,get length(){return m.size}}})}</script>`;

/** What may be loaded. The page's own frame takes the rule over from the frame around it.
 *  The closed address has the same rule in `app/src-tauri/src/features/page_frame/mod.rs`. */
function rule(hosts: string[]): string {
    const from = hosts.map(host => ` https://${host}`).join('');
    return `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'${from}; style-src 'unsafe-inline'${from}; img-src data: blob:${from}; font-src data:${from}; `
        + "media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; webrtc 'block'";
}

const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** The rights of both frames: scripts and forms, but no origin, no windows, no files and no way to the page around them */
export const FRAME_RIGHTS = 'allow-scripts allow-forms';

/** What the inner frame shows: the page with its storage, or the drawing on a page of its own */
export function framePage({ kind, text }: Pick<ChatArtifact, 'kind' | 'text'>): string {
    if (kind === 'drawing') return `<!doctype html><style>html,body{height:100%;margin:0}body{display:grid;place-items:center}svg{max-width:100%;max-height:100%}</style>${text}`;
    // Before the doctype it would switch the browser to its old rules for pages
    const place = /<head(?:\s[^>]*)?>/i.exec(text) ?? /<html(?:\s[^>]*)?>/i.exec(text) ?? /<!doctype[^>]*>/i.exec(text);
    const at = place ? place.index + place[0].length : 0;
    return text.slice(0, at) + STORAGE + text.slice(at);
}

/** The document for a frame without an origin, where the App has no address for it (`PageFrame.tsx`).
 *  Not stopped by any rule a document can carry: `<link rel="prerender">`, `<link rel="preconnect">` and WebRTC (README, "The closed address").
 *  It holds a second frame with the page, because only the rule of a frame around it also stops the page from going to an address. */
export function frameDocument(artifact: Pick<ChatArtifact, 'kind' | 'text'>, hosts: string[] = []): string {
    return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${rule(hosts)}">`
        + '<style>html,body,iframe{display:block;width:100%;height:100%;margin:0;border:0;overflow:hidden}</style>'
        + `<iframe title="Page" sandbox="${FRAME_RIGHTS}" allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'" referrerpolicy="no-referrer" srcdoc="${attribute(framePage(artifact))}"></iframe>`;
}
