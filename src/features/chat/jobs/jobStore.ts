import { create } from 'zustand';
import { CepError } from '../../../api/client/cep';
import { ApiError } from '../../../api/client/errors';
import { workApi, type WorkChat, type WorkJob } from '../../../api/engine/work/work.api';
import { JobResults } from './jobResults';
import { drawJobRows } from './jobRows';

/** How often the list is read while an agent works. */
const EVERY_MS = 2000;
/** Pauses after reads that failed, and between looks for a result that is not in the chat's log yet. */
const RETRY_MS = [2000, 5000, 10_000, 30_000], LOOK_MS = [1000, 2000, 5000, 15_000];
/** Looks for the results of jobs that were over when the chat was opened, and of jobs that ended since. */
const LOOKS = { opened: 5, ended: 30 };
/** A message that is sent waits this long at most for results that belong before it. */
const SETTLE_MS = 2000;

interface JobStore {
    /** The jobs of each chat, newest first. */
    jobs: Record<string, WorkJob[]>;
    /** Finished jobs the user has closed, and the ones that were over when the chat was opened. */
    closed: Record<string, true>;
    /** Session of the agent whose own conversation is open. */
    open: string | null;
}
export const useJobStore = create<JobStore>(() => ({ jobs: {}, closed: {}, open: null }));

/** A state that this App does not know is not an end. */
export const isWorking = (job: WorkJob): boolean => !['completed', 'failed', 'cancelled'].includes(job.status);

export const closeFinished = (chatId: string, which: (job: WorkJob) => boolean = () => true): void => useJobStore.setState(state => ({
    closed: { ...state.closed, ...Object.fromEntries((state.jobs[chatId] ?? []).filter(job => !isWorking(job) && which(job)).map(job => [job.task_id, true as const])) },
}));

/** The Engine has no such method, or this sign-in may not use it: it says so again every time. */
const isRefused = (error: unknown): boolean => error instanceof CepError ? [-32601, -32002].includes(error.code)
    : error instanceof ApiError && [401, 403].includes(error.status);
const isGone = (error: unknown): boolean => error instanceof CepError && error.code === -32004;

const after = (pauses: number[], tries: number): number => pauses[Math.min(tries, pauses.length - 1)];

/**
 * Follows the jobs of one chat. `work.list` is the only source: it is read when the chat is opened, at once after
 * `poke` (an event of the call, a start, a stop), and every two seconds while an agent works. So the same list is right
 * in a call, without one, and after a reload. After a refusal only a `poke` asks again; any other failure is tried
 * again with growing pauses. Results that no call has told are brought into the chat from here.
 */
export class JobWatch {
    private timer: ReturnType<typeof setTimeout> | undefined;
    private readonly stopped = new AbortController();
    private readonly results: JobResults;
    private reading: Promise<void> | null = null;
    private again = false;
    private first = true;
    /** Reads in a row that failed. */
    private failed = 0;
    /** Looks for the results that are missing now, how many there may be, and when the next one is due. */
    private looks = 0;
    private most = LOOKS.opened;
    private due = 0;

    constructor(private readonly chat: WorkChat) { this.results = new JobResults(chat.session_id); void this.run(); }

    /** Reads the list now. Resolves after a read that began after this call. */
    poke(): Promise<void> {
        this.looks = this.due = 0;
        if (this.reading) this.again = true;
        return this.run();
    }

    /** Before a message is sent: an agent may have ended just now, and its result stands before the message in the Engine's log. */
    async settled(): Promise<void> {
        const jobs = this.jobs;
        if (!jobs.some(isWorking) && !this.results.missing(jobs).length) return;
        await Promise.race([this.poke(), new Promise(done => setTimeout(done, SETTLE_MS))]);
    }

    stop(): void { this.stopped.abort(); clearTimeout(this.timer); }

    private get jobs(): WorkJob[] { return useJobStore.getState().jobs[this.chat.session_id] ?? []; }

    private run(): Promise<void> {
        clearTimeout(this.timer);
        return this.reading ??= (async () => {
            let next: number | undefined;
            do {
                this.again = false;
                // An error of the page while the rows are drawn must not end the reading for good
                next = await this.read().catch(error => { console.warn('[Agents] The list could not be shown:', error); return after(RETRY_MS, this.failed++); });
            } while (this.again && !this.stopped.signal.aborted);
            this.reading = null;
            if (next !== undefined && !this.stopped.signal.aborted) this.timer = setTimeout(() => void this.run(), next);
        })();
    }

    /** One read of the list, and a look for missing results. The pause until the next one, if there is to be one. */
    private async read(): Promise<number | undefined> {
        const id = this.chat.session_id, set = (jobs: WorkJob[]) => {
            // The same list again: nothing is drawn for it
            if (JSON.stringify(jobs) !== JSON.stringify(this.jobs)) useJobStore.setState(state => ({ jobs: { ...state.jobs, [id]: jobs } }));
        };
        const known = new Map(this.jobs.map(job => [job.task_id, job]));
        let jobs: WorkJob[];
        try { jobs = await workApi.list(this.chat, this.stopped.signal); } catch (error) {
            if (this.stopped.signal.aborted) return;
            if ((isRefused(error) || isGone(error)) && known.size) set([]);
            return isRefused(error) ? undefined : after(RETRY_MS, this.failed++);
        }
        if (this.stopped.signal.aborted) return;
        this.failed = 0;
        set(jobs);
        drawJobRows(id, jobs);
        // What was over before the chat was opened is in its messages. One that was seen here at work is news
        if (this.first) closeFinished(id, job => !known.has(job.task_id));
        this.first = false;
        if (jobs.some(job => { const before = known.get(job.task_id); return !isWorking(job) && before && isWorking(before); })) { this.looks = this.due = 0; this.most = LOOKS.ended; }
        const look = await this.look(jobs);
        return jobs.some(isWorking) ? Math.min(EVERY_MS, look ?? EVERY_MS) : look;
    }

    private async look(jobs: WorkJob[]): Promise<number | undefined> {
        if (!this.results.missing(jobs).length || this.looks >= this.most) return;
        // The chat cannot take a row now; that is no look
        if (this.results.waits) return EVERY_MS;
        if (Date.now() >= this.due) {
            const missing = await this.results.look(jobs).catch(() => true);
            drawJobRows(this.chat.session_id, jobs);
            if (!missing) return;
            this.due = Date.now() + after(LOOK_MS, this.looks++);
        }
        return Math.max(0, this.due - Date.now());
    }
}
