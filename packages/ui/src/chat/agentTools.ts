type Args = Record<string, unknown>;

/** now, past, and after "could not" */
type Verb = [now: string, past: string, base: string];
const READ: Verb = ['Reading', 'Read', 'read'], SEARCH: Verb = ['Searching', 'Searched', 'search'], LOOK: Verb = ['Looking into', 'Looked into', 'look into'], RUN: Verb = ['Running', 'Ran', 'run'];
const FILE = ['path', 'file_path', 'file'], PLACE = ['url', 'uri'], WORDS = ['query', 'q'];

/** What kind of work a step is, for its picture. */
export type StepKind = 'search' | 'page' | 'file' | 'command' | 'other';
interface Doing { kind: StepKind; verb: Verb; /** The arguments that say what it is about, and the words when they are missing. */ about: string[]; else: string }
const page = (verb: Verb): Doing => ({ kind: 'page', verb, about: PLACE, else: 'a page' }), file = (verb: Verb): Doing => ({ kind: 'file', verb, about: FILE, else: 'a file' });
const command: Doing = { kind: 'command', verb: RUN, about: [], else: 'a command' };

/** A tool in plain words. Any other tool keeps its own name. */
const DOING: Record<string, Doing> = {
    web_search: { kind: 'search', verb: SEARCH, about: WORDS, else: 'the web' }, search: { kind: 'search', verb: SEARCH, about: WORDS, else: '' }, web_discover: { kind: 'search', verb: ['Looking for', 'Looked for', 'look for'], about: [], else: 'pages' },
    web_fetch: page(READ), fetch: page(READ), fetch_url: page(READ), read_page: page(READ), web_crawl: page(READ), open_page: page(['Opening', 'Opened', 'open']), http_request: page(['Asking', 'Asked', 'ask']),
    read_file: file(READ), read_text_file: file(READ), write_file: file(['Writing', 'Wrote', 'write']), edit_file: file(['Changing', 'Changed', 'change']),
    list_directory: { ...file(LOOK), else: 'a folder' }, directory_tree: { ...file(LOOK), else: 'a folder' }, create_directory: { ...file(['Making', 'Made', 'make']), else: 'a folder' },
    move_file: { ...file(['Moving', 'Moved', 'move']), about: ['source'] }, run_command: command, terminal: command, bash: command,
};
const doing = (tool: string): Doing | undefined => Object.prototype.hasOwnProperty.call(DOING, tool) ? DOING[tool] : undefined;
export const stepKind = (tool: string): StepKind => doing(tool)?.kind ?? 'other';

/** Arguments of a call as an object; a text is read as JSON. Null: they are no object. */
export function callArguments(value: unknown): Args | null {
    let read = value;
    if (typeof value === 'string') { try { read = JSON.parse(value); } catch { return null; } }
    return read && typeof read === 'object' && !Array.isArray(read) ? read as Args : null;
}

const lastPart = (path: string) => path.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || path;
const hostOf = (address: string) => { try { return new URL(address).host || address; } catch { return address; } };

/** One step of an agent in plain words: "Reading example.com" while it runs, then "Read example.com", or "Could not read example.com". */
export function stepWords(tool: string, parameters?: unknown, how: 'running' | 'completed' | 'failed' = 'running'): string {
    const known = doing(tool), [now, past, base] = known?.verb ?? ['Using', 'Used', 'use'];
    const verb = how === 'running' ? now : how === 'completed' ? past : `Could not ${base}`;
    if (!known) return `${verb} ${tool.replace(/[_-]+/g, ' ').trim()}`;
    const args = callArguments(parameters), value = known.about.map(key => args?.[key]).find(item => typeof item === 'string' && item) as string | undefined;
    if (known.kind === 'search') return `${verb}${known.else && ` ${known.else}`}${value ? `: ${value}` : ''}`;
    return `${verb} ${value === undefined ? known.else : known.kind === 'page' ? hostOf(value) : lastPart(value)}`;
}

/** A piece of the sentence of a waiting call: our words, or an exact value of its arguments. */
export type AskPart = { text: string } | { value: string };
export interface AskSentence { parts: AskPart[]; /** So many arguments are not in the sentence. */ more: number }

const one = (words: string, key: string): [string[], (args: Args) => AskPart[]] => [[key], args => [{ text: words }, { value: String(args[key]) }]];
/** Tool, the arguments that its sentence says, and the sentence. */
const ASK: Record<string, [keys: string[], sentence: (args: Args) => AskPart[]]> = {
    web_search: one('search the web for', 'query'), web_fetch: one('read the page', 'url'), read_page: one('read the page', 'url'),
    read_file: one('read the file', 'path'), read_text_file: one('read the file', 'path'), list_directory: one('see what is in', 'path'), create_directory: one('make the folder', 'path'),
    move_file: [['source', 'destination'], args => [{ text: 'move' }, { value: String(args.source) }, { text: 'to' }, { value: String(args.destination) }]],
};
const LONGEST = 200;
/** With one of these the call may do another thing than the sentence says, such as sending data to a page. */
const TURNS = /^(method|body|data|headers?|command|script|action|mode|operation)$/i;

/**
 * What a waiting call will do, as a sentence made only of its real tool name and arguments, and how many arguments the
 * sentence leaves out. Null when no sentence is sure: another tool, a missing argument, one that can change what is done,
 * or a value that is long or has hidden characters. The card shows the name and the arguments themselves then.
 */
export function askWords(tool: string, parameters: unknown): AskSentence | null {
    const known = Object.prototype.hasOwnProperty.call(ASK, tool) ? ASK[tool] : undefined, args = callArguments(parameters);
    if (!known || !args) return null;
    const [keys, sentence] = known, more = Object.keys(args).filter(key => !keys.includes(key));
    const plain = (value: unknown) => typeof value === 'string' && value.trim() !== '' && value.length <= LONGEST && !/\p{C}/u.test(value);
    return keys.every(key => plain(args[key])) && !more.some(key => TURNS.test(key)) ? { parts: sentence(args), more: more.length } : null;
}
