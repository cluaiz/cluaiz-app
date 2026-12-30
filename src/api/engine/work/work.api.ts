import { callCep } from '../../client/cep';
import { ApiError } from '../../client/errors';

export type WorkStatus = 'working' | 'input_required' | 'completed' | 'failed' | 'cancelled';

/** A call of the job that waits for a yes or no; answered with `approvals.approve` or `approvals.reject`. */
export interface WorkApproval { approval_id: string; tool: string; category?: string; parameters?: unknown; capabilities?: string[]; timeout_seconds?: number }

/** Work an agent does beside a chat, as `work.list` gives it. */
export interface WorkJob {
    task_id: string;
    title: string;
    /** The technical id of the agent: the last part of `session_id`. An older Engine gives null for its default worker. */
    agent: string | null;
    /** The name people see, one agent for each name of a chat. */
    agent_name?: string;
    /** The agent's own conversation, "<chat>/agents/<name>". */
    session_id: string;
    model?: string;
    status: WorkStatus;
    /** How many steps it has made. */
    step?: number | null;
    /** What it does now; when it is over, the start of its result. */
    text?: string | null;
    created_at: string;
    ended_at?: string | null;
    reason?: string | null;
    result?: string | null;
    approval?: WorkApproval | null;
}

export interface WorkChat { session_id: string; project_id?: string }
export interface WorkStart extends WorkChat { request_id: string; message: string; title?: string; agent?: string; model?: string; approval_mode?: string }

function jobsOf(reply: { jobs?: WorkJob[] } | undefined): WorkJob[] {
    const jobs = reply?.jobs;
    if (!Array.isArray(jobs) || !jobs.every(job => typeof job?.task_id === 'string' && typeof job.session_id === 'string')) throw new ApiError('Engine returned an invalid list of agents', 200, 'INVALID_CEP_RESPONSE', 'work.list');
    return jobs;
}

export const workApi = {
    /** Whether agents can work beside a chat here: the Engine offers the methods to this sign-in. Throws when it gave no answer to that. */
    available: () => callCep<{ methods?: { name?: string }[] }>('rpc.discover', { group: 'work' })
        .then(found => Boolean(found?.methods?.some(method => method?.name === 'work.list'))),
    /** Newest first. */
    list: (chat: WorkChat, signal?: AbortSignal) => callCep<{ jobs?: WorkJob[] }>('work.list', chat, { signal }).then(jobsOf),
    /** The work of every chat of this user. An Engine that gives one chat only refuses this (-32602); the Tasks page then asks for each chat of the last day. */
    all: (signal?: AbortSignal) => callCep<{ jobs?: WorkJob[] }>('work.list', {}, { signal }).then(jobsOf),
    start: (start: WorkStart) => callCep<{ task_id: string }>('work.start', start, { timeoutMs: 30_000 }),
    cancel: (chat: WorkChat, task_id: string) => callCep<unknown>('work.cancel', { ...chat, task_id }),
};
