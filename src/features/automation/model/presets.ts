import { freshId, type FlowValue } from './flowDoc';

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);

/**
 * A ready step, or a few steps in a row, that the nodes panel adds as one item: another automation to run, a file or
 * folder to read, a list to filter. Every preset is written with the Engine's own step kinds, so it needs no Engine
 * change and the file shows exactly what runs.
 *
 * In its text, `<step0>` is the id the preset's first step gets, and `steps.<before>.output` is the output of the
 * step it is placed after (the trigger, when it starts the flow).
 */
export interface Preset { key: string; title: string; description: string; kind: string; steps: FlowValue[] }

const BEFORE = { var: 'steps.<before>.output' };
const data = (key: string, title: string, description: string, expr: unknown): Preset =>
    ({ key: `data:${key}`, title, description, kind: 'set', steps: [{ id: key, set: { result: { expr } } }] });

/** Files, folders, projects and what the Engine remembers (`fs.*`, `ingest`, `projects.*`, `workspace.*`, `embeddings.search`) */
export const SOURCE_PRESETS: Preset[] = [
    { key: 'source:read_file', title: 'Read a file', kind: 'call', description: 'The text of one file (base64 when it is not text). Pick the file in the step.',
        steps: [{ id: 'read_file', call: 'fs.read', with: { path: '' } }] },
    { key: 'source:read_document', title: 'Read a document\'s text', kind: 'call',
        description: 'The text of a PDF, DOCX, DOC or text file, cut into chunks (the Engine\'s ingest). Pick the file in the step.',
        steps: [{ id: 'document', call: 'ingest', with: { source: '' } }] },
    { key: 'source:read_folder', title: 'Read a folder or project', kind: 'call',
        description: 'Every file in a folder and its sub-folders, read one by one. Pick the folder or project in the first step.',
        steps: [
            { id: 'folder', set: { folder: '' } },
            { id: 'files', call: 'fs.list', with: { path: '${{ vars.folder }}', root: '${{ vars.folder }}', recursive: true } },
            { id: 'read_files', each: { expr: { filter: [{ var: 'steps.files.output.items' }, { not: { var: 'item.is_folder' } }] } }, as: 'file', parallel: 4,
                do: [{ id: 'read', call: 'fs.read', with: { path: '${{ vars.folder }}/${{ file.path }}' } }] },
        ] },
    { key: 'source:list_folder', title: 'List a folder', kind: 'call', description: 'The files and folders in a folder, with size and time, without reading them.',
        steps: [{ id: 'list_folder', call: 'fs.list', with: { path: '', root: '', recursive: false } }] },
    { key: 'source:write_file', title: 'Write a file', kind: 'call', description: 'Writes text to a file; missing folders are made.',
        steps: [{ id: 'write_file', call: 'fs.write', with: { path: '', text: '${{ steps.<before>.output }}' } }] },
    { key: 'source:projects', title: 'List the projects', kind: 'call', description: 'The workspace\'s projects with their folders, newest change first.',
        steps: [{ id: 'projects', call: 'projects.list', with: {} }] },
    { key: 'source:project_rules', title: 'Project rules, skills and memory', kind: 'call',
        description: 'A project\'s agent files: AGENTS.md instructions, rules, skills and memory facts. Pick the project in the step.', steps: [{ id: 'project_rules', call: 'workspace.index', with: { path: '' } }] },
    { key: 'source:search', title: 'Search by meaning', kind: 'call',
        description: 'Notes, project facts, chats and documents most alike a text, best first. Needs an embedding model.',
        steps: [{ id: 'search', call: 'embeddings.search', with: { query: '', k: 5, sources: ['note', 'fact', 'document'] } }] },
    // The index is a session of the automation, found again by its title: a second run embeds only the files that changed
    { key: 'source:search_folder', title: 'Search a folder by meaning', kind: 'call',
        description: 'Reads the PDF, Word and text files of a folder or project, and gives the parts closest to a question. Pick the folder and write the question in the first step. Needs an embedding model.',
        steps: [
            { id: 'folder', set: { folder: '', question: '' } },
            { id: 'sessions', call: 'sessions.list', with: {} },
            { id: 'known', set: { index: { expr: { get: [{ find_item: [{ var: 'steps.sessions.output.sessions' },
                { eq: [{ var: 'item.title' }, { concat: ['Folder index: ', { var: 'vars.folder' }] }] }] }, 'id'] } } } },
            { id: 'new_index', when: { empty: { var: 'vars.index' } }, call: 'sessions.create', with: { kind: 'run', title: 'Folder index: ${{ vars.folder }}' } },
            { id: 'index', set: { index: { expr: { default: [{ var: 'vars.index' }, { var: 'steps.new_index.output.id' }] } } } },
            { id: 'files', call: 'fs.list', with: { path: '${{ vars.folder }}', root: '${{ vars.folder }}', recursive: true } },
            { id: 'add_files', each: { expr: { filter: [{ var: 'steps.files.output.items' },
                { all: [{ not: { var: 'item.is_folder' } }, { matches: [{ lower: { var: 'item.path' } }, '\\.(pdf|docx?|txt|md|csv|html?)$'] }] }] } }, as: 'file', stop_on_error: false,
                do: [
                    { id: 'text', call: 'ingest', with: { source: '${{ vars.folder }}/${{ file.path }}' } },
                    { id: 'keep', call: 'embeddings.put_document', with: { session_id: '${{ vars.index }}', ref: '${{ file.path }}',
                        text: { expr: { join: [{ pluck: [{ var: 'steps.text.output.processed_sources[0].parts' }, 'text'] }, '\n\n'] } } } },
                ] },
            { id: 'embedded', when: { some: [{ var: 'steps.add_files.output' }, { ne: [{ var: 'item' }, null] }] }, repeat: [{ id: 'pause', wait: { for: '2s' } }, { id: 'state', call: 'embeddings.status', with: { session_id: '${{ vars.index }}' } }],
                until: { any: [{ eq: [{ var: 'steps.state.output.sources.document.model' }, null] },
                    { all: [{ gt: [{ default: [{ var: 'steps.state.output.session.document.chunks' }, 0] }, 0] },
                        { gte: [{ var: 'steps.state.output.session.document.embedded' }, { var: 'steps.state.output.session.document.chunks' }] }] }] }, max: 300 },
            { id: 'search_folder', call: 'embeddings.search', with: { query: '${{ vars.question }}', k: 5, session_id: '${{ vars.index }}', sources: ['document'] } },
        ] },
];

/** n8n's Data transformation nodes as `set` steps on the Engine's list operators; each reads the step before it */
export const DATA_PRESETS: Preset[] = [
    data('filter', 'Filter', 'Keeps the items that make a condition true. Change the condition in the step.', { filter: [BEFORE, { ne: [{ var: 'item' }, null] }] }),
    data('sort', 'Sort', 'Sorts the items by a field (here name), a to z or smallest first.', { sort: [BEFORE, 'name'] }),
    data('limit', 'Limit', 'Keeps the first 10 items.', { slice: [BEFORE, 0, 10] }),
    data('remove_duplicates', 'Remove duplicates', 'Drops repeated items; the first is kept.', { unique: BEFORE }),
    data('pick_fields', 'Keep some fields', 'Keeps only these fields of each item (here name).', { map: [BEFORE, { pick: [{ var: 'item' }, ['name']] }] }),
    data('field_values', 'Field values', 'The value of one field from each item (here name), as a list.', { pluck: [BEFORE, 'name'] }),
    data('count', 'Count', 'How many items there are.', { size: BEFORE }),
    data('sum', 'Sum', 'Adds up one field of every item (here amount).', { sum: { pluck: [BEFORE, 'amount'] } }),
    data('merge_lists', 'Join lists', 'One list from two lists, in order.', { concat_lists: [BEFORE, []] }),
];

/** Another saved automation as a `run` step (Engine `run/reaching.rs`); `with` is filled in the step from its inputs */
export const automationPreset = (name: string, description?: string): Preset =>
    ({ key: `automation:${name}`, title: name, kind: 'run', description: description || `Runs ${name} and waits for its outputs`, steps: [{ id: name, run: name }] });

/** The preset's steps as they go into the file: fresh ids for every step (inner ones too), and every reference to a
 * preset step (`steps.files.output`, `<step0>`) following its new id. `<before>` stays for `fillBefore`. */
export function presetSteps(preset: Preset, used: Set<string>): FlowValue[] {
    const ids = new Map<string, string>();
    const name = (id: string) => { if (!ids.has(id)) { const made = freshId(id, used); used.add(made); ids.set(id, made); } return ids.get(id)!; };
    // Ids first, so a reference later in the preset finds the new id of an earlier step
    const walkIds = (value: unknown): void => {
        if (Array.isArray(value)) value.forEach(walkIds);
        else if (isObject(value)) Object.entries(value).forEach(([key, item]) => { if (key === 'id' && typeof item === 'string') name(item); else walkIds(item); });
    };
    walkIds(preset.steps);
    const first = ids.values().next().value ?? '';
    return mapStrings(preset.steps, (text, key) => key === 'id' ? ids.get(text) ?? text
        : text.replace(/steps\.([A-Za-z0-9_]+)\./g, (whole, id: string) => ids.has(id) ? `steps.${ids.get(id)}.` : whole).replace(/<step0>/g, first)) as FlowValue[];
}

/** `steps.<before>.output` as what is there to read where the preset goes (a step's output, a loop's item), or the trigger's data */
export const fillBefore = <T>(value: T, ref: string | null): T =>
    mapStrings(value, text => text.replace(/steps\.<before>\.output/g, () => ref ?? 'trigger')) as T;

/** Whether a value still asks for the step before it */
export const needsBefore = (value: unknown) => JSON.stringify(value).includes('<before>');

function mapStrings(value: unknown, change: (text: string, key: string | null) => string, key: string | null = null): unknown {
    if (Array.isArray(value)) return value.map(item => mapStrings(item, change));
    if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, mapStrings(item, change, name)]));
    return typeof value === 'string' ? change(value, key) : value;
}
