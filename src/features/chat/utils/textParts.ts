/** A part is closed at the first safe place behind this many characters. */
const PART = 400;
/** After an empty line this begins something new whatever stood before: a heading, a fence, or plain words (no list, table, quotation or HTML). */
const NEW = /^(?:#{1,6}\s|`{3,}|~{3,}|\*{0,2}["'(“‘]?\p{L})/u;
const FENCE = /^(`{3,}|~{3,})(.*)$/;
const ITEM = /^( *)(?:[-*+]|\d{1,9}[.)])( +)/;
/** HTML that goes on behind an empty line, and what ends it (CommonMark 4.6, kinds 1 to 5). */
const HTML: [RegExp, RegExp][] = [
    [/^<(?:pre|script|style|textarea)(?=[\s>]|$)/i, /<\/(?:pre|script|style|textarea)>/i],
    [/^<!--/, /-->/], [/^<\?/, /\?>/], [/^<![a-z]/i, />/], [/^<!\[CDATA\[/, /\]\]>/],
];
const LINK = /^ {0,3}\[(?!\^)((?:[^\[\]\\]|\\.)+)\]:\s*\S/;
/** The mark of a note. Marks and notes get their numbers from the whole text. */
const NOTE = /\[\^[^\]\s]+\]/;

/** What goes on over empty lines, and the quotation (`quotes`) or list item (`base`: its first column) that it stands in. */
interface Open { quotes: number; base: number; ends(line: string): boolean }

const label = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

function read(text: string) {
    const parts: string[] = [], links = new Map<string, string>(), lines = text.split('\n');
    // A head of data stands at the start of the text only
    let head = /^---\r?$/.test(lines[0]) && lines.length > 1, from = 0, at = 0, empty = false, afterLink = false, notes = false;
    let open: Open | undefined, quotes = 0, items: number[] = [];
    lines.forEach((written, number) => {
        const line = written.replace(/\r$/, '').replace(/\t/g, '    ');
        const start = at;
        at += written.length + 1;
        if (head) { if (number && line.startsWith('---')) head = false; return; }
        let rest = line, depth = 0;
        for (let mark; (!open || depth < open.quotes) && (mark = /^ {0,3}> ?/.exec(rest)); depth += 1) rest = rest.slice(mark[0].length);
        const indent = rest.length - rest.trimStart().length, blank = !rest.trim();
        if (open) {
            // The end of its quotation or list item ends it too
            if (depth === open.quotes && (blank || indent >= open.base)) { if (open.ends(rest.slice(open.base))) open = undefined; empty = false; return; }
            open = undefined;
        }
        if (empty && !notes && start - from >= PART && NEW.test(line)) { parts.push(text.slice(from, start)); from = start; }
        if (!notes && NOTE.test(line.replace(/`[^`]*`/g, ''))) notes = true;
        const link = (empty || afterLink || !number) && LINK.exec(line);
        if (link && !links.has(label(link[1]))) links.set(label(link[1]), line.trim());
        afterLink = Boolean(link);
        if (depth !== quotes) items = [];
        quotes = depth;
        if (!blank) {
            if (empty) items = items.filter(column => column <= indent);
            let base = items.filter(column => column <= indent).at(-1) ?? 0, column = base, body = rest.slice(base);
            for (let mark; (mark = ITEM.exec(body)) && mark[1].length < 4;) {
                column += mark[0].length - (mark[2].length > 4 ? mark[2].length - 1 : 0);
                items = [...items.filter(before => before < column), column];
                body = rest.slice(base = column);
            }
            const own = body.length - body.trimStart().length, words = body.trimStart(), fence = own < 4 ? FENCE.exec(words) : null, html = own < 4 && !fence ? HTML.find(([begins]) => begins.test(words)) : undefined;
            if (fence && !(fence[1][0] === '`' && fence[2].includes('`'))) {
                const end = new RegExp(`^ {0,3}\\${fence[1][0]}{${fence[1].length},}\\s*$`);
                open = { quotes, base, ends: next => end.test(next) };
            } else if (html && !html[1].test(words)) open = { quotes, base, ends: next => html[1].test(next) };
        }
        // What stands at the edge of the page ends the lists before it
        if (open) items = items.filter(column => column <= open!.base);
        empty = !line.trim();
    });
    parts.push(text.slice(from));
    return { parts, links, open: Boolean(open) || head };
}

/**
 * Cuts Markdown into parts that look the same when each is drawn alone. While the text grows, all parts but the last
 * stay the same string, so only the last one is read and drawn again. From the first mark of a note (`[^1]`) on nothing
 * is cut, because all notes of a text stand together at its end.
 */
export const textParts = (text: string): string[] => text.length <= PART ? [text] : read(text).parts;

/** The same parts as they are drawn. The target of `[words][1]` can stand anywhere, mostly at the end, so a part that uses one gets a copy of its line. */
export function drawnParts(text: string): string[] {
    if (text.length <= PART) return [text];
    const { parts, links, open } = read(text);
    if (!links.size || parts.length === 1) return parts;
    return parts.map((part, at) => {
        // Behind an open fence it would be code
        if (open && at === parts.length - 1) return part;
        const used = new Set([...part.matchAll(/\[((?:[^\[\]\\]|\\.)+)\]/g)].map(match => label(match[1])));
        const missing = [...links].filter(([name, line]) => used.has(name) && !part.includes(line));
        return missing.length ? `${part}\n\n${missing.map(([, line]) => line).join('\n')}` : part;
    });
}
