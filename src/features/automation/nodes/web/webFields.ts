/**
 * How the web nodes' sections read and write a tool step's `with`. Pure, so the unit tests check the YAML each one
 * makes (`test/automation_web_nodes.test.cjs`). The fields are the tools' own (cluaiz-tools `plugins/http-request`,
 * `plugins/web-search`); the Engine and the tool still check every value.
 */
type Input = Record<string, unknown>;
const object = (value: unknown): value is Input => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The methods that send a body */
export const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE'];
export const METHODS = ['GET', 'HEAD', 'OPTIONS', ...WRITES];
export const isWrite = (input: unknown) => object(input) && WRITES.includes(String(input.method ?? 'GET'));
/** The calls the Engine asks the owner about before each run: a write, or any call with a connection or a file
 * (`agents/src/plugins/http.rs` `protected`) */
export const asksApproval = (input: unknown) => object(input) && (isWrite(input) || input.connection !== undefined || input.file !== undefined);

/** The HTTP body kinds the tool takes, one at a time and only on a write; `file` uploads one project file */
export type Body = 'none' | 'json' | 'text' | 'form' | 'file';
export const BODIES: { value: Body; label: string }[] = [{ value: 'none', label: 'None' }, { value: 'json', label: 'JSON' },
    { value: 'text', label: 'Text' }, { value: 'form', label: 'Form (URL encoded)' }, { value: 'file', label: 'File from the project' }];

export function bodyOf(input: unknown): Body {
    if (!object(input)) return 'none';
    return (['json', 'text', 'form', 'file'] as const).find(kind => input[kind] !== undefined) ?? 'none';
}

/** The changes that switch the body to another kind: the other kinds go, the new one starts empty (a file names the
 * automation's project, `project`; the tool needs its path and SHA-256 too) */
export function bodyChanges(input: unknown, next: Body, project = ''): [string, unknown][] {
    const now = bodyOf(input);
    if (now === next) return [];
    const start: Record<Body, unknown> = { none: undefined, json: {}, text: '', form: [], file: { project_id: project, path: '', sha256: '' } };
    return [...(now === 'none' ? [] : [[now, undefined] as [string, unknown]]), ...(next === 'none' ? [] : [[next, start[next]] as [string, unknown]])];
}

/** A method change: a read takes no body, so a body goes with a move to GET, HEAD or OPTIONS */
export function methodChanges(input: unknown, method: string): [string, unknown][] {
    const body = bodyOf(input);
    return [['method', method], ...(!WRITES.includes(method) && body !== 'none' ? [[body, undefined] as [string, unknown]] : [])];
}

/** `[name, value]` pairs (query, form) as rows and back; empty rows are left out of the file */
export type Pair = { name: string; value: string };
export const pairsOf = (value: unknown): Pair[] => Array.isArray(value)
    ? value.filter(Array.isArray).map(item => ({ name: String(item[0] ?? ''), value: String(item[1] ?? '') })) : [];
export const pairsValue = (rows: Pair[]): [string, string][] | undefined => {
    const kept = rows.filter(row => row.name || row.value).map(row => [row.name, row.value] as [string, string]);
    return kept.length ? kept : undefined;
};

/** Read a web page's Fields (n8n's Extraction Values): `{ name: { selector, attribute? } }`, at most 12, each with a
 * name of 1 to 64 characters and a selector (web-search `selection.rs`) */
export type FieldRow = { name: string; selector: string; attribute: string };
export const MAX_FIELDS = 12;
export const MAX_FIELD_NAME = 64;
export const fieldKept = (row: FieldRow) => Boolean(row.name.trim()) && row.name.trim().length <= MAX_FIELD_NAME && Boolean(row.selector.trim());
export const fieldRowsOf = (value: unknown): FieldRow[] => object(value)
    ? Object.entries(value).map(([name, field]) => ({ name, selector: object(field) ? String(field.selector ?? '') : String(field ?? ''),
        attribute: object(field) && field.attribute !== undefined ? String(field.attribute) : '' })) : [];
export function fieldsValue(rows: FieldRow[]): Input | undefined {
    const kept = rows.filter(fieldKept);
    if (!kept.length) return undefined;
    return Object.fromEntries(kept.slice(0, MAX_FIELDS).map(row => [row.name.trim(),
        { selector: row.selector, ...(row.attribute ? { attribute: row.attribute } : {}) }]));
}

/** web_fetch formats; Fields and Exclude need a row selector and the text or CSV format (`selection.rs`) */
export const FORMATS = ['text', 'html', 'markdown', 'json', 'csv', 'links', 'images', 'ids', 'classes', 'metadata'];
export const fieldsAllowed = (input: unknown) => object(input) && typeof input.selector === 'string' && input.selector !== ''
    && ['text', 'csv', undefined].includes(input.format as string | undefined) && input.attribute === undefined;

/** One operation of a tool with several (browser, MongoDB, SQL read or write): a change keeps only the fields the new
 * operation takes, so the file never holds a field the tool refuses. MongoDB always names the connection the tool was
 * set up with: a write must send exactly connectionId "preconfigured", database, collection and documents
 * (`agents/src/mcp/database_guard.rs`) */
export function keepFields(input: unknown, schema: unknown, ref = ''): Input {
    const now = object(input) ? input : {};
    const properties = object(schema) && object(schema.properties) ? schema.properties : null;
    const kept = properties ? Object.fromEntries(Object.entries(now).filter(([name]) => name in properties)) : now;
    return /^mcp:mongodb(-write)?\//.test(ref) ? { ...kept, connectionId: 'preconfigured' } : kept;
}
