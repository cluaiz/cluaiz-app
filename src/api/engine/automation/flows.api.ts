import { callCep, CepError } from '../../client/cep';
import { callCepTask, cancelCepTask, type TaskObserver } from '../../client/cepTask';
import { ApiError } from '../../client/errors';
import { useAgentsHome } from '../../../store/workspace/useAgentsHome';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import type { AutomationDraftRequest, AutomationDraftResult, AutomationExplainRequest, AutomationExplanation,
    AutomationFixRequest, AutomationFixResult, FlowFile, FlowNodes, FlowRef, FlowRun, FlowSave, FlowSchema,
    FlowSource, FlowSummary, FlowValidation, FolderPlaces, MissingPermissions, PermissionsAsked, PermissionsYes, RunDetail, RunPage, RunStatus } from './flows.types';

const object = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const formats = new Set(['yaml', 'json']);
const runStatuses = new Set<RunStatus>(['queued', 'running', 'waiting', 'succeeded', 'failed', 'cancelled']);
const invalid = (method: string) => new ApiError('Automation returned an invalid response', 200, 'INVALID_FLOWS_RESPONSE', method);

/** The Engine project whose automations these calls work on: the home chosen in the Agents section.
 * Personal sends none, and the Engine uses its default workspace. */
export function automationProject(): string | undefined {
    return useAgentsHome.getState().home ?? undefined;
}

/** A project id, or null for Personal; left out, the home chosen now */
export type Home = string | null;

/** Runs of every place at once: `automations.runs` with neither `project` nor `personal` */
export const EVERY_PLACE = '*';
/** What the Engine itself sorts out: only these statuses, only runs created at or after this time (RFC 3339) */
export interface RunFilter { status?: RunStatus[]; since?: string }

/** The params of a call, with `other`'s project when given (null: Personal), else the chosen home's */
const inProject = <T extends object>(params: T, other?: Home): T & { project?: string } => {
    const project = other === undefined ? automationProject() : other ?? undefined;
    return project ? { ...params, project } : params;
};

/** An automation summary: it belongs to a project (`project`), found by `name`. */
function flow(value: unknown, method: string): FlowSummary {
    if (!object(value) || !text(value.name) || !text(value.project) || typeof value.enabled !== 'boolean'
        || (value.triggers !== undefined && !Array.isArray(value.triggers))
        || (value.problems !== undefined && !Array.isArray(value.problems))) throw invalid(method);
    return value as unknown as FlowSummary;
}

function run(value: unknown, method: string): FlowRun {
    if (!object(value) || !text(value.run_id) || !text(value.automation) || !runStatuses.has(value.status as RunStatus)
        || !text(value.created_at)) throw invalid(method);
    return value as unknown as FlowRun;
}

function runId(result: unknown, method: string): string {
    if (!object(result) || !text(result.run_id)) throw invalid(method);
    return result.run_id;
}

function runList(result: unknown): RunPage {
    if (!object(result) || !Array.isArray(result.runs)) throw invalid('automations.runs');
    return { runs: result.runs.map(value => run(value, 'automations.runs')), next: text(result.next) ? result.next : null };
}

/** Per Engine address: whether it knows `automations.runs` `personal` (false after it refused the field once) */
const personalKnown = new Map<string, boolean>();
const refusedPersonal = (error: unknown) => error instanceof CepError && error.code === -32602
    && /unknown field `?personal/.test(`${error.message} ${JSON.stringify(error.data ?? '')}`);
/** A folder as the Engine compares run projects (`project_key`): forward slashes, no trailing slash, lower case */
const folderKey = (folder: string) => folder.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/**
 * Personal's runs: only those of the current folder's automations. Without `personal: true` the Engine lists every
 * project's runs. An Engine from before the field refuses it (-32602 unknown field); then the runs are kept whose
 * `project` is the current folder (`workspace.get`). When the folder cannot be read, or a run does not name its
 * project, the whole list is shown, as before: nothing is left out on a guess. Each page is the Engine's page of every
 * project's runs with the others taken out, so a page can be short or empty while older pages still hold Personal runs
 * (`readRuns` goes on through such pages).
 */
async function personalRuns(params: { name?: string; after?: string; limit?: number } & RunFilter, signal?: AbortSignal): Promise<RunPage> {
    const engine = useConnectionStore.getState().getBaseUrl();
    if (personalKnown.get(engine) !== false) {
        try {
            const runs = runList(await callCep<unknown>('automations.runs', { ...params, personal: true }, { signal }));
            personalKnown.set(engine, true);
            return runs;
        } catch (error) {
            if (!refusedPersonal(error)) throw error;
            personalKnown.set(engine, false);
        }
    }
    const page = runList(await callCep<unknown>('automations.runs', params, { signal }));
    const folder = await callCep<unknown>('workspace.get', {}, { signal }).catch(() => null);
    if (!object(folder) || !text(folder.path) || !page.runs.every(item => text(item.project))) return page;
    return { ...page, runs: page.runs.filter(item => folderKey(item.project!) === folderKey(folder.path as string)) };
}

/** Changes must answer for the automation that was asked for. */
function changed(result: unknown, ref: FlowRef, method: string): FlowSummary {
    if (!object(result)) throw invalid(method);
    const value = flow(result.automation, method);
    if (value.name !== ref.name) throw invalid(method);
    return value;
}

/** The permissions an automation still needs the owner to confirm, when that is why a call was refused. */
export function missingPermissions(error: unknown): MissingPermissions | null {
    if (!(error instanceof CepError) || !object(error.data) || error.data.type !== 'permissions_unconfirmed') return null;
    const missing = error.data.permissions_missing ?? error.data.permissions_needed;
    if (!object(missing)) return {};
    return Object.fromEntries(Object.entries(missing).filter(([, names]) => Array.isArray(names) && names.length)
        .map(([kind, names]) => [kind, (names as unknown[]).map(String)]));
}

/** The places as one text, whatever their order */
const placesKey = (places?: FolderPlaces) => JSON.stringify(Object.entries(places ?? {}).sort());

/**
 * What the user must be asked before the call is sent again; null: the error is something else. After a `yes` it is
 * asked again only when a folder leads to a place that the user has not seen: a link can change in between, and a yes
 * never counts for another place.
 */
export function permissionsAsked(error: unknown, yes: PermissionsYes = false): PermissionsAsked | null {
    const missing = missingPermissions(error);
    if (!missing) return null;
    const { folders_lead_to: places } = (error as CepError).data as { folders_lead_to?: FolderPlaces };
    if (yes && (!places || placesKey(places) === placesKey(yes === true ? undefined : yes))) return null;
    return places ? { missing, places } : { missing };
}

/** The yes to what was asked, for the next call */
export const yesTo = (asked: PermissionsAsked): PermissionsYes => asked.places ?? true;

/** The yes as a call sends it. The places go back as the Engine wrote them, and only when it named some: an older Engine refuses the field. */
export const agreed = (yes: PermissionsYes): { permissions_confirmed?: true; folders_lead_to?: FolderPlaces } =>
    yes ? { permissions_confirmed: true, ...(yes !== true && { folders_lead_to: yes }) } : {};

/** Sends until it is done or refused for good; `ask` shows the question and gives the user's yes or no. */
export async function sendAsking<T>(send: (yes: PermissionsYes) => Promise<T>, ask: (asked: PermissionsAsked) => boolean): Promise<T> {
    for (let yes: PermissionsYes = false; ;) {
        try { return await send(yes); } catch (reason) {
            const asked = permissionsAsked(reason, yes);
            if (!asked || !ask(asked)) throw reason;
            yes = yesTo(asked);
        }
    }
}

/** Automation's `automations.*` methods; served at /v1/cep beside the Engine's own methods. */
export const flowsApi = {
    /** `project`: another registered project's automations (a run step's picker); else the chosen home's */
    list: async (signal?: AbortSignal, project?: Home): Promise<FlowSummary[]> => {
        const result = await callCep<unknown>('automations.list', inProject({}, project), { signal });
        if (!object(result) || !Array.isArray(result.automations)) throw invalid('automations.list');
        return result.automations.map(value => flow(value, 'automations.list'));
    },
    enable: async (ref: FlowRef, yes: PermissionsYes = false, signal?: AbortSignal, project?: Home): Promise<FlowSummary> =>
        changed(await callCep('automations.enable', inProject({ name: ref.name, ...agreed(yes) }, project), { signal }),
            ref, 'automations.enable'),
    disable: async (ref: FlowRef, signal?: AbortSignal, project?: Home): Promise<FlowSummary> =>
        changed(await callCep('automations.disable', inProject({ name: ref.name }, project), { signal }), ref, 'automations.disable'),
    get: async (ref: FlowRef, signal?: AbortSignal, project?: Home): Promise<FlowFile> => {
        const result = await callCep<unknown>('automations.get', inProject({ name: ref.name, as: 'text' }, project), { signal });
        if (!object(result) || typeof result.text !== 'string' || !formats.has(result.format as string)) throw invalid('automations.get');
        return { flow: changed(result, ref, 'automations.get'), format: result.format as FlowFile['format'], text: result.text };
    },
    /** The automation-file version this Automation writes and the file's JSON Schema */
    schema: async (signal?: AbortSignal): Promise<FlowSchema> => {
        const result = await callCep<unknown>('automations.schema', {}, { signal });
        if (!object(result) || !text(result.version) || !object(result.schema)) throw invalid('automations.schema');
        return result as unknown as FlowSchema;
    },
    /** The automation-file version this Automation writes, e.g. for a new file. */
    schemaVersion: async (signal?: AbortSignal): Promise<string> => {
        const result = await callCep<unknown>('automations.schema', {}, { signal });
        if (!object(result) || !text(result.version)) throw invalid('automations.schema');
        return result.version;
    },
    /** What steps can run on this Engine (installed tools, CEP methods), with the step kinds, triggers and operators */
    nodes: async (signal?: AbortSignal): Promise<FlowNodes> => {
        const result = await callCep<unknown>('automations.nodes', {}, { signal });
        if (!object(result) || !Array.isArray(result.nodes)) throw invalid('automations.nodes');
        const list = (value: unknown) => Array.isArray(value) ? value.filter(object) : [];
        return {
            nodes: result.nodes.filter(node => object(node) && text(node.ref) && (node.step === 'tool' || node.step === 'call')) as unknown as FlowNodes['nodes'],
            steps: list(result.steps) as unknown as FlowNodes['steps'],
            triggers: list(result.triggers) as unknown as FlowNodes['triggers'],
            operators: list(result.operators) as unknown as FlowNodes['operators'],
        };
    },
    validate: async (source: FlowSource, signal?: AbortSignal, project?: Home): Promise<FlowValidation> => {
        const params = {
            ...(source.name ? { name: source.name } : {}),
            ...(source.text !== undefined ? { text: source.text, format: source.format } : {}),
        };
        const result = await callCep<unknown>('automations.validate', inProject(params, project), { signal });
        if (!object(result) || typeof result.valid !== 'boolean' || !Array.isArray(result.problems)) throw invalid('automations.validate');
        return result as unknown as FlowValidation;
    },
    save: async (params: FlowSave, signal?: AbortSignal, project?: Home): Promise<FlowSummary> => {
        const payload = {
            text: params.text,
            format: params.format,
            ...(params.overwrite !== undefined ? { overwrite: params.overwrite } : {}),
            ...(params.permissions_confirmed !== undefined ? { permissions_confirmed: params.permissions_confirmed } : {}),
            ...(params.folders_lead_to ? { folders_lead_to: params.folders_lead_to } : {}),
            ...(params.enable !== undefined ? { enable: params.enable } : {}),
        };
        const result = await callCep<unknown>('automations.save', inProject(payload, project), { signal });
        if (!object(result)) throw invalid('automations.save');
        return flow(result.automation, 'automations.save');
    },
    remove: async (ref: FlowRef, signal?: AbortSignal, project?: Home): Promise<void> => {
        const result = await callCep<unknown>('automations.delete', inProject({ name: ref.name }, project), { signal });
        if (!object(result) || result.removed !== ref.name) throw invalid('automations.delete');
    },
    /** Starts a run and returns its id; the run itself goes on as an Engine task. `mocks` (step id → output) are used
     * instead of running those steps: the editor's pinned outputs. */
    run: async (ref: FlowRef & { mocks?: Record<string, unknown> }, signal?: AbortSignal, project?: Home): Promise<string> =>
        runId(await callCep<unknown>('automations.run', inProject({ name: ref.name, ...(ref.mocks && { mocks: ref.mocks }) }, project), { signal }), 'automations.run'),
    /** Runs a copy of the automation that is not saved (the editor's part of it), with the owner's yes to its permissions, and to the
     *  places of its folders when the Engine asked for that (`permissionsAsked`) */
    runCopy: async (automation: Record<string, unknown>, mocks?: Record<string, unknown>, signal?: AbortSignal, project?: Home, yes: PermissionsYes = true): Promise<string> =>
        runId(await callCep<unknown>('automations.run', inProject({ automation, ...agreed(yes), ...(mocks && { mocks }) }, project), { signal }), 'automations.run'),
    /** Stops a run still going: its Engine task is cancelled, and the steps not finished end as cancelled */
    stop: async (taskId: string, signal?: AbortSignal): Promise<void> => { await cancelCepTask('automations.run', taskId, signal); },
    /** A new run that reuses the earlier run's outputs before `from` and runs from that step. */
    rerunFrom: async (run: string, from: string, signal?: AbortSignal): Promise<string> =>
        runId(await callCep<unknown>('automations.rerun_from', { run_id: run, from }, { signal }), 'automations.rerun_from'),
    /** The chosen home's runs: a project's by its id, Personal's with `personal: true` (see `personalRuns`) */
    runs: async (ref?: FlowRef, signal?: AbortSignal, project?: Home): Promise<FlowRun[]> =>
        (await flowsApi.runsPage(ref, undefined, signal, project)).runs,
    /** One page of runs; `after` is the `next` of the page before (older runs); `limit`: runs per page, 1-200 (the
     *  Engine's default 20); `project` `EVERY_PLACE`: Personal and every project in one list */
    runsPage: async (ref?: FlowRef, after?: string, signal?: AbortSignal, project?: Home, limit?: number, filter: RunFilter = {}): Promise<RunPage> => {
        const wanted = { ...(ref?.name && { name: ref.name }), ...(after && { after }), ...(limit && { limit }),
            ...(filter.status?.length && { status: filter.status }), ...(filter.since && { since: filter.since }) };
        if (project === EVERY_PLACE) return runList(await callCep<unknown>('automations.runs', wanted, { signal }));
        const params = inProject(wanted, project);
        return params.project ? runList(await callCep<unknown>('automations.runs', params, { signal })) : personalRuns(params, signal);
    },
    /** Every page of the run's step records (`next`), so a loop of many rounds is shown whole, and its trigger data */
    runGet: async (runId: string, signal?: AbortSignal): Promise<RunDetail> => {
        const steps: RunDetail['steps'] = [];
        let after: string | undefined, value: FlowRun | undefined, trigger: Record<string, unknown> | undefined;
        for (let page = 0; page < 50; page++) {
            const result = await callCep<unknown>('automations.run_get', { run_id: runId, limit: 1000, ...(after && { after }) }, { signal });
            if (!object(result) || !Array.isArray(result.steps)) throw invalid('automations.run_get');
            value = run(result.run, 'automations.run_get');
            if (value.run_id !== runId || !result.steps.every(step => object(step) && text(step.id) && text(step.status))) {
                throw invalid('automations.run_get');
            }
            steps.push(...result.steps as RunDetail['steps']);
            if (object(result.trigger)) trigger = result.trigger;
            if (!text(result.next)) break;
            after = result.next;
        }
        return { run: value!, steps, ...(trigger && { trigger }) };
    },
    /** The whole trigger of a run, without its steps: a run's record in the list holds only the trigger's id and kind */
    runTrigger: async (runId: string, signal?: AbortSignal): Promise<Record<string, unknown> | undefined> => {
        const result = await callCep<unknown>('automations.run_get', { run_id: runId, steps: false }, { signal });
        return object(result) && object(result.trigger) ? result.trigger : undefined;
    },
    explain: async (params: AutomationExplainRequest, signal?: AbortSignal): Promise<AutomationExplanation> => {
        const result = await callCep<unknown>('automations.explain', inProject(params), { signal });
        if (!object(result) || typeof result.summary !== 'string' || !Array.isArray(result.triggers) || !Array.isArray(result.steps)) {
            throw invalid('automations.explain');
        }
        return result as unknown as AutomationExplanation;
    },
    draft: (params: AutomationDraftRequest, signal?: AbortSignal, observer?: TaskObserver): Promise<AutomationDraftResult> =>
        callCepTask<AutomationDraftResult>('automations.draft', inProject(params), signal, observer),
    fix: (params: AutomationFixRequest, signal?: AbortSignal, observer?: TaskObserver): Promise<AutomationFixResult> =>
        callCepTask<AutomationFixResult>('automations.fix', params, signal, observer),
};

/** The calls an open editor makes, all in the project it was opened in (null: Personal), whichever home is chosen later */
export function flowsIn(project: Home) {
    return {
        get: (ref: FlowRef, signal?: AbortSignal) => flowsApi.get(ref, signal, project),
        validate: (source: FlowSource, signal?: AbortSignal) => flowsApi.validate(source, signal, project),
        save: (params: FlowSave, signal?: AbortSignal) => flowsApi.save(params, signal, project),
        enable: (ref: FlowRef, yes: PermissionsYes = false, signal?: AbortSignal) => flowsApi.enable(ref, yes, signal, project),
        disable: (ref: FlowRef, signal?: AbortSignal) => flowsApi.disable(ref, signal, project),
        run: (ref: FlowRef & { mocks?: Record<string, unknown> }, signal?: AbortSignal) => flowsApi.run(ref, signal, project),
        runCopy: (automation: Record<string, unknown>, mocks?: Record<string, unknown>, signal?: AbortSignal, yes?: PermissionsYes) => flowsApi.runCopy(automation, mocks, signal, project, yes),
        runs: (ref?: FlowRef, signal?: AbortSignal) => flowsApi.runs(ref, signal, project),
        runsPage: (ref?: FlowRef, after?: string, signal?: AbortSignal, limit?: number) => flowsApi.runsPage(ref, after, signal, project, limit),
        schemaVersion: flowsApi.schemaVersion, rerunFrom: flowsApi.rerunFrom, runGet: flowsApi.runGet, stop: flowsApi.stop,
    };
}
export type EditorFlows = ReturnType<typeof flowsIn>;
