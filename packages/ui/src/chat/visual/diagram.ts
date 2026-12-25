import { CHART_KINDS, chartKind } from './parse';

/** First line of each kind of diagram, by the word a model may use as the language of the block */
const DIAGRAMS: Partial<Record<string, string>> = {
    mindmap: 'mindmap', flowchart: 'flowchart TD', graph: 'flowchart TD', sequencediagram: 'sequenceDiagram', timeline: 'timeline', gantt: 'gantt',
    statediagram: 'stateDiagram-v2', 'statediagram-v2': 'stateDiagram-v2', erdiagram: 'erDiagram', classdiagram: 'classDiagram', gitgraph: 'gitGraph',
};
/** Not `in`: a block may call itself `constructor`, which every object has */
const isDiagram = (word: string) => Object.prototype.hasOwnProperty.call(DIAGRAMS, word);
/** Languages whose blocks are drawn */
const DRAWN = ['chart', 'stats', 'mermaid', 'html', 'svg', 'markdown', ...CHART_KINDS, ...Object.keys(DIAGRAMS)];

export type BlockKind = 'chart' | 'stats' | 'diagram' | 'waiting';

/** What a code block of an answer asks for by its language, or undefined for plain code. `waiting`: nothing is written yet
 *  and the language may be half written, so the place is kept and no empty code block is shown. */
export function blockKind(language: string, value: string): BlockKind | undefined {
    const word = language.toLowerCase();
    if (word === 'chart' || word === 'stats') return word;
    if (word === 'mermaid' || isDiagram(word)) return 'diagram';
    if ((CHART_KINDS as readonly string[]).includes(word)) return 'chart';
    return !value && DRAWN.some(name => name.startsWith(word)) ? 'waiting' : undefined;
}

/** The text of a chart whose kind stands only in the language of its block */
export function chartText(language: string, value: string): string {
    const [first = ''] = value.trimStart().split('\n', 1), [word] = first.split('|');
    if (language.toLowerCase() === 'chart' || chartKind(word) || /^pie\s/i.test(first)) return value;
    // "Sales | ₹" is the first line without its kind; a row has a number
    return !first.startsWith('|') && first.includes('|') && !/\d/.test(first) ? `${language} | ${value.trimStart()}` : `${language}\n${value}`;
}

/** Brackets in the words of a mind map would be read as the form of the box, and the words before them are lost. In quotes they are words. */
const quoted = (text: string) => /[()[\]{}]/.test(text) ? `"${text.replace(/"/g, "'")}"` : text;

function mindmapLine(line: string): string {
    const [, space, text] = /^(\s*)(?:[-*+]\s+|\d+[.)]\s+)*(.*?)\s*$/.exec(line)!;
    if (!text || text.startsWith('::')) return space + text;
    // `root((Topic))` and `a[Topic]` are forms. "Price(monthly)" is words, unless its text is quoted.
    const form = /^([^\s()[\]{}]*)(\(\(|\{\{|\[|\()(.*?)(\)\)|\}\}|\]|\))$/.exec(text);
    if (form && { '((': '))', '{{': '}}', '[': ']', '(': ')' }[form[2]] === form[4] && (form[2] !== '(' || !form[1] || form[1] === 'root' || /^".*"$/.test(form[3]))) {
        return space + form[1] + form[2] + quoted(form[3].replace(/^"(.*)"$/, '$1')) + form[4];
    }
    return space + (quoted(text) === text ? text : `[${quoted(text)}]`);
}

/** What a node may say between `@{` and `}`; a picture or an icon would be loaded from its address */
const SAYS = /^(shape|label|type|alias|animate|animation|curve|ticket|assigned|priority)$/;

function nodeText(text: string): string {
    return text.replace(/@\{(?:((?:"(?:[^"\\]|\\[\s\S])*"|'[^']*'|[^"'}])*)\})?/g, (_, inner?: string) => {
        // Not closed, or the quotes do not match: no node any more, so Mermaid refuses the text and it is shown as code
        if (inner === undefined) return '@ {';
        const kept = [...inner.matchAll(/(?:^|[,\n{])\s*["']?([^\s"':,]+)["']?\s*:\s*("(?:[^"\\]|\\[\s\S])*"|'[^']*'|[^,\n"']+)/g)].filter(([, name]) => SAYS.test(name));
        return kept.length ? `@{ ${kept.map(([, name, value]) => `${name}: ${value.trim()}`).join(', ')} }` : ' ';
    });
}

/** Kinds whose nodes take colours of the model */
const COLOURED = /^(flowchart|graph|state|class|er|requirement|quadrant|block|treemap|venn)/;

/** Mermaid loads an address as soon as it draws, also with `securityLevel: 'strict'`. This drops what can hold one:
 *  pictures and icons of nodes, colours, and the settings of an actor. */
function withoutAddresses(text: string, kind: string): string {
    const own = nodeText(text);
    if (COLOURED.test(kind)) {
        return own.split('\n').filter(line => !/^\s*(?:style|linkStyle|classDef)(?:\s|$)/i.test(line)).join('\n').replace(/;\s*(?:style|linkStyle|classDef)\s+[^\s;]+\s+[\w-]+\s*:[^;\n]*/gi, '');
    }
    // A space before the bracket: the words stay, and CSS sees no function
    return own.replace(/(^|;)[^\S\n]*(?:links?|properties|details)\s+[^:\n]+:[^\n]*/gim, kind === 'sequencediagram' ? '$1' : '$&')
        .split('\n').map(line => /(?:url|src|image|image-set)\(/i.test(line.replace(/\\([0-9a-f]{1,6})\s?/gi, (_, code: string) => String.fromCodePoint(Math.min(parseInt(code, 16), 0x10ffff))).replace(/\\/g, ''))
            ? line.replace(/\\/g, '').replace(/(url|src|image|image-set)\(/gi, '$1 (') : line).join('\n');
}

/** Settings of the model: `%%{…}%%`, and a head between lines of `---`, of which the title stays */
function withoutSettings(value: string): string {
    let text = value.replace(/\r\n?/g, '\n'), before = '', title = '';
    while (text !== before) {
        before = text;
        text = text.replace(/%%\{[\s\S]*?\}%%\s*/g, '').replace(/^\s*---[^\S\n]*\n([\s\S]*?)\n[^\S\n]*---[^\S\n]*(?:\n|$)/, (_, head: string) => {
            title ||= /^\s*title\s*:\s*(.+?)\s*$/m.exec(head)?.[1].replace(/^(["'])(.*)\1$/, '$2') ?? '';
            return '';
        });
    }
    text = text.replace(/%%\{/g, '%% ');
    return title ? `---\ntitle: ${JSON.stringify(title)}\n---\n${text}` : text;
}

/** Mermaid text as its reader takes it: the kind on the first line, no settings, colours and addresses of the model, whole words. */
export function diagramText(language: string, value: string): string {
    const [, head, body] = /^(---\n.*\n---\n)?([\s\S]*)$/.exec(withoutSettings(value))!;
    const start = isDiagram(language.toLowerCase()) ? DIAGRAMS[language.toLowerCase()] : undefined;
    let text = body;
    const kind = () => (text.split('\n').find(line => line.trim() && !line.trim().startsWith('%%')) ?? '').trim().split(/[\s:]/, 1)[0].toLowerCase();
    if (start && !isDiagram(kind())) text = `${start}\n${text}`;
    const is = kind();
    text = withoutAddresses(text, is);
    if (is === 'mindmap') { const lines = text.split('\n'), at = lines.findIndex(line => line.trim().toLowerCase() === 'mindmap') + 1; text = [...lines.slice(0, at), ...lines.slice(at).map(mindmapLine)].join('\n'); }
    return (head ?? '') + text;
}
