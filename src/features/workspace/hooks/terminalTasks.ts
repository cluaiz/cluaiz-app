import { callCep, CepError } from '../../../api/client/cep';
import { cancelCepTask } from '../../../api/client/cepTask';
import { ApiError } from '../../../api/client/errors';

const method = 'system.exec';
type Ticket = { id: string; start: number };
export const taskKey = (origin: string, tab: string) => 'code.job.v1:' + JSON.stringify([origin, tab]);
export function ticket(key: string): Ticket | undefined {
    try {
        const data = JSON.parse(localStorage.getItem(key) || 'null');
        if (typeof data?.id === 'string' && data.id && Number.isFinite(data.start)) return data;
    } catch { /* No persistent storage. */ }
}
export function savedTabs(origin: string) {
    const tabs = ['sess-1'];
    try {
        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith('code.job.v1:')) continue;
            const [scope, tab] = JSON.parse(key.slice('code.job.v1:'.length));
            if (scope === origin && /^sess-\d+$/.test(tab) && !tabs.includes(tab) && ticket(key)) tabs.push(tab);
        }
    } catch { /* Storage disabled. */ }
    return tabs;
}
function pause(ms: number, signal: AbortSignal) {
    return new Promise<void>(resolve => {
        const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
        const timer = setTimeout(done, ms);
        signal.addEventListener('abort', done, { once: true });
        if (signal.aborted) done();
    });
}
const launches = new Set<string>();
export async function startTerminal(key: string, command: string, approval?: string) {
    if (launches.has(key)) throw Error('A command is starting in this tab.');
    launches.add(key);
    try {
        const dispatch = () => launch(key, command, approval);
        if (typeof navigator !== 'undefined' && navigator.locks) {
            return await navigator.locks.request(key, { ifAvailable: true }, lock => {
                if (!lock) throw Error('A command is starting in another window.');
                return dispatch();
            });
        }
        return await dispatch();
    }
    finally { launches.delete(key); }
}
async function launch(key: string, command: string, approval?: string) {
    if (ticket(key)) throw Error('A command is already attached to this tab.');
    // Do not abort an accepted launch on tab close. Keep its receipt for reattachment.
    const request = (interactive: boolean) => callCep<{ task: { method: string; task_id: string } }>(method, {
        command, background: true, ...(interactive ? { interactive: true } : {}), ...(approval ? { _meta: { approval } } : {}),
    });
    const result = await request(true).catch(error => {
        // Only a schema rejection proves that no process was started.
        if (error instanceof CepError && error.code === -32602 && /unknown field .interactive/.test(error.message)) return request(false);
        throw error;
    });
    if (result?.task?.method !== method || !result.task.task_id) throw Error('No terminal task receipt. Check the process before running again.');
    const job = { id: result.task.task_id, start: Date.now() };
    try { localStorage.setItem(key, JSON.stringify(job)); } catch { /* Still watch the live job. */ }
    return job;
}

export const stopTerminal = (id: string, signal: AbortSignal) => cancelCepTask(method, id, signal);

type View = { method: string; task_id: string; status: string; next: number; events: { output?: string; interactive?: boolean }[] };
export async function watchTerminal(key: string, job: Ticket, signal: AbortSignal, write: (s: string) => void, ready?: (online: boolean) => void) {
    let interactive = false;
    let after = 0, failures = 0, ended = false;
    const clear = () => {
        if (ticket(key)?.id === job.id) try { localStorage.removeItem(key); } catch { /* Read-only storage. */ }
    };
    for (;;) {
        signal.throwIfAborted();
        try {
            const view = await callCep<View>('tasks.get', { task_id: job.id, after }, { signal });
            signal.throwIfAborted();
            if (view?.method !== method || view.task_id !== job.id || !Array.isArray(view.events) ||
                !Number.isSafeInteger(view.next) || view.next < after) throw Error('Invalid terminal task response.');
            if (failures) write('\r\n[Reconnected]\r\n');
            if (view.next - after > view.events.length) write('\r\n[Earlier output expired]\r\n');
            for (const event of view.events) {
                if (typeof event.interactive === 'boolean') interactive = event.interactive;
                if (typeof event.output === 'string') write(event.output);
            }
            ready?.(interactive && view.status === 'working');
            after = view.next;
            if (view.status === 'cancelled') { clear(); return { exit_code: null, status: 'stopped', output: '[Stopped]' }; }
            if (view.status === 'completed' || view.status === 'failed') {
                ended = true;
                const result = await callCep<{ exit_code: number | null }>('tasks.result', { task_id: job.id, wait_ms: 0 }, { signal });
                signal.throwIfAborted();
                clear();
                if (result.exit_code !== null && !Number.isInteger(result.exit_code)) throw Error('Invalid terminal exit status.');
                return { exit_code: result.exit_code, status: result.exit_code === 0 ? 'success' : 'error', output: '' };
            }
            if (view.status !== 'working') throw Error('Unexpected terminal task state.');
            failures = 0;
            await pause(interactive ? 100 : 500, signal);
        } catch (err) {
            signal.throwIfAborted();
            if (err instanceof CepError) { if (ended || err.code === -32004) clear(); throw err; }
            if (!(err instanceof TypeError || err instanceof ApiError && [0, 502, 503, 504].includes(err.status))) throw err;
            ready?.(false);
            const delay = Math.min(30, 2 ** Math.min(failures++, 5));
            if (failures <= 5) write('\r\n[Connection lost. Checking again in ' + delay + 's]\r\n');
            await pause(delay * 1000, signal);
        }
    }
}

// Serialize writes, coalescing keys while a packet is in flight. Never replay uncertain input.
export function terminalKeyboard(id: string, signal: AbortSignal, failed: () => void) {
    let pending = '', sending = false, blocked = false;
    const block = () => {
        pending = '';
        blocked = true;
        if (!signal.aborted) failed();
    };
    async function drain() {
        sending = true;
        try {
            while (pending && !signal.aborted) {
                const data = pending;
                pending = '';
                const result = await callCep<{ accepted: boolean }>('system.terminal_input', { task_id: id, data }, { signal });
                if (result?.accepted !== true) throw Error('Input not accepted');
            }
        } catch {
            block();
        } finally { sending = false; }
    }
    return (data: string) => {
        if (signal.aborted || !data) return;
        if (blocked) { failed(); return; }
        if (new TextEncoder().encode(pending + data).length > 8192) { block(); return; }
        pending += data;
        if (!sending) void drain();
    };
}
