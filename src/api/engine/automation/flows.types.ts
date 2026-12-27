export type RunStatus = 'queued' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'cancelled';

/** `status`: active, disabled, manual, waiting_for_permission, error, or one that is newer than this App; `message` is its reason */
export interface FlowTrigger { id: string; kind: string; status?: string; next_at?: string | null; message?: string | null }
export interface FlowProblem { severity: string; code: string; path: string; message: string; line?: number; column?: number }

export interface FlowSummary {
    name: string; project: string; path: string; format: string; enabled: boolean;
    description?: string; triggers?: FlowTrigger[]; problems?: FlowProblem[]; tags?: string[];
    warnings?: number; updated_at?: string;
    /** The file's content hash; changes whenever the file changes */
    hash?: string;
    last_run?: { run_id: string; status: RunStatus; finished_at?: string | null } | null;
}

export interface FlowRun {
    run_id: string; automation: string; project?: string; status: RunStatus;
    trigger?: { id?: string; kind: string; at?: string } | null;
    /** `step`: the step that failed; `details` of an approval that was refused: `approved`, `by` (owner or timeout), `note`, `at` */
    error?: { message?: string; type?: string; kind?: string; step?: string | null; details?: unknown } | null;
    waiting_for?: { kind: string; step?: string; until?: string; question?: string } | null;
    created_at: string; started_at?: string | null; finished_at?: string | null;
    running_ms?: number; steps_done?: number; dry_run?: boolean;
    /** The run this one was started again from */
    rerun_of?: { run_id: string; from_step?: string } | null;
    /** The Engine task the run goes on in: cancelling it stops the run */
    task_id?: string | null;
}

/** One page of `automations.runs`, newest first; `next` is the cursor of the following older page (none: the last) */
export interface RunPage { runs: FlowRun[]; next: string | null }

export interface RunStep {
    id: string; kind: string; status: string; place?: string;
    attempts?: { started_at?: string; ms?: number; error?: { message?: string } | null }[];
    input?: unknown; output?: unknown; error?: { message?: string; kind?: string } | null;
}

/** A run, its step records (every page) and the data its trigger brought (`trigger.*` in the run) */
export interface RunDetail { run: FlowRun; steps: RunStep[]; trigger?: Record<string, unknown> }

export interface FlowRef { name: string }

export type FlowFormat = 'yaml' | 'json';
export interface FlowFile { flow: FlowSummary; format: FlowFormat; text: string }
export interface FlowSource { text: string; format: FlowFormat; name?: string }
export interface FlowValidation { valid: boolean; problems: FlowProblem[]; permissions_needed?: MissingPermissions; permissions_missing?: MissingPermissions }
export interface FlowSave extends FlowSource { overwrite?: boolean; permissions_confirmed?: boolean; folders_lead_to?: FolderPlaces; enable?: boolean }

/** `data.permissions_missing` of a `permissions_unconfirmed` error: kind → names */
export type MissingPermissions = Record<string, string[]>;

/** Folders of the permissions that are links: the folder as it is written, and the place it leads to */
export type FolderPlaces = Record<string, string>;
/** What a refused call asks the user */
export interface PermissionsAsked { missing: MissingPermissions; places?: FolderPlaces }
/** The user's answer: no, yes, or yes to the places that were shown */
export type PermissionsYes = boolean | FolderPlaces;

/** A JSON Schema as Automation sends it */
export type JsonSchema = Record<string, unknown>;

/** Something a `tool` or `call` step can run, from `automations.nodes` */
export interface FlowNodeRef {
    ref: string; step: 'tool' | 'call'; source: string; title?: string; description?: string;
    input_schema?: JsonSchema | null; output_schema?: JsonSchema | null;
    scope?: string; sends?: boolean; destructive?: boolean; needs_approval?: boolean;
}
export interface FlowKindInfo { kind: string; fields: string[]; description?: string }
export interface FlowOperator { name: string; group?: string; arguments?: number; returns?: string }
/** The palette of `automations.nodes`: what steps can run here, and the step kinds, triggers and operators */
export interface FlowNodes { nodes: FlowNodeRef[]; steps: FlowKindInfo[]; triggers: FlowKindInfo[]; operators: FlowOperator[] }
/** `automations.schema`: the automation-file version and the file's JSON Schema */
export interface FlowSchema { version: string; versions?: string[]; formats?: FlowFormat[]; schema: JsonSchema }

export interface AutomationExplainRequest {
    name?: string; text?: string; format?: FlowFormat; automation?: Record<string, unknown>;
    mode?: 'plain' | 'model'; language?: string; model?: string;
}
export interface AutomationExplanation {
    summary: string; triggers: string[];
    steps: { id: string; text: string; depth?: number; list?: string }[];
    touches: string[]; warnings: string[]; model?: string;
}
export interface AutomationDraftRequest {
    request: string; model?: string; tools?: string[]; automation?: Record<string, unknown>;
    format?: FlowFormat; test?: boolean; sample?: Record<string, unknown>; rounds?: number; language?: string;
}
export interface AutomationDraftResult {
    automation: Record<string, unknown>; text: string; format: FlowFormat;
    explanation: AutomationExplanation; problems: FlowProblem[]; permissions_needed: MissingPermissions;
    missing: unknown[]; test_run_id: string | null; test: unknown; model: string;
}
export interface AutomationFixRequest { run_id?: string; automation?: Record<string, unknown>; note?: string; model?: string }
export interface AutomationFixResult {
    diagnosis: string; changes: unknown[]; automation: Record<string, unknown>;
    problems: FlowProblem[]; cause_outside_automation?: boolean; model: string;
}
