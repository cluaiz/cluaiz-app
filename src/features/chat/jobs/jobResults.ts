import { chatHistoryApi } from '../../../api/engine/chat/history';
import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import type { WorkJob } from '../../../api/engine/work/work.api';
import { isTemporaryRow } from '../../../store/chat/temporaryRow';
import { useChatStore } from '../../../store/chat/useChatStore';
import { jobRowKey, readLog, show, telling, textOf } from '../call/loggedRows';

/** Events that are stepped over at once on the way back to the start of a job. */
const STEP_BACK = 1000;

/** Whether the Engine writes a result into the chat: not for a stopped job, and not for one that a restart ended. */
const isLogged = ({ status, reason }: WorkJob): boolean => status === 'completed' || (status === 'failed' && reason !== 'engine_restarted');

/**
 * Brings results that no call has told into the open chat. The Engine writes them into the chat's log; a chat with
 * messages of the App shows the App's records only, so the result is saved as one there, once, with an id made from the
 * log's event id. What the user has deleted stays away: the log knows that the App had a record of it.
 */
export class JobResults {
    /** Results that are in the chat, were deleted from it, or stand above the loaded messages. */
    private readonly settled = new Set<string>();
    /** The event the reading starts from, for jobs that began at `since` or later. */
    private start: { since: number; seq: number } | null = null;

    constructor(private readonly chatId: string) {}

    /** Whether results of these jobs are not in the chat yet. */
    missing(jobs: WorkJob[]): WorkJob[] {
        for (const row of useChatStore.getState().sessions[this.chatId]?.messages ?? []) if (row.job && !isTemporaryRow(row)) this.settled.add(jobRowKey(row.job));
        return jobs.filter(job => isLogged(job) && !this.settled.has(jobRowKey(job)) && !telling.has(job.task_id));
    }

    /** The chat cannot take a row now: its messages are not loaded, or an answer is being written behind the last one. */
    get waits(): boolean {
        const { sessions, streamingSessionId } = useChatStore.getState();
        return sessions[this.chatId]?.hasOlderMessages === undefined || streamingSessionId === this.chatId;
    }

    /** Shows the results that the log has by now. True: some are still missing. */
    async look(jobs: WorkJob[]): Promise<boolean> {
        const missing = this.missing(jobs);
        if (!missing.length || this.waits) return missing.length > 0;
        const { rows, records } = await readLog(this.chatId, await this.startOf(missing));
        const found = missing.flatMap(job => rows.filter(row => row.job && !row.gone && jobRowKey(row.job) === jobRowKey(job)).slice(-1)).sort((a, b) => a.seq - b.seq);
        for (const row of found) {
            const key = jobRowKey(row.job!), reply = rows.find(item => !item.gone && item.pos === row.pos + 1 && item.seq > row.seq);
            // Without a reply it is only half written, or a call begins to tell it
            if (!reply) continue;
            if ((records.get(key) ?? 0) < row.seq && await this.hasPlace(row.pos)) {
                const text = await textOf(this.chatId, row.text, row.job!.title);
                const said = reply.role === 'assistant' ? await textOf(this.chatId, reply.text, '') : '';
                // A call or a typed message can have begun meanwhile
                if (this.waits || telling.has(row.job!.task_id)) return true;
                await show(this.chatId, { ...row, text });
                if (said) await show(this.chatId, { ...reply, text: said });
            }
            this.settled.add(key);
        }
        return this.missing(jobs).length > 0;
    }

    /** In a chat that only the Engine wrote in, a row above the newest messages comes with its page. Saved by the App, it would hide all others. */
    private async hasPlace(pos: number): Promise<boolean> {
        const { messages } = await chatRecordsApi.messages(this.chatId, 20);
        return !messages.some(message => message.id.startsWith('engine-message:')) || messages.some(message => message.id === `engine-message:${pos}`);
    }

    /** The log grows with the chat, so it is read from about the start of the oldest of these jobs. */
    private async startOf(jobs: WorkJob[]): Promise<number> {
        const since = Math.min(...jobs.map(job => Date.parse(job.created_at) || 0));
        if (this.start && this.start.since <= since) return this.start.seq;
        let seq = (await chatRecordsApi.header(this.chatId)).last_seq || 1;
        while (seq > 1) {
            seq = Math.max(1, seq - STEP_BACK);
            const [event] = (await chatHistoryApi.getEvents({ session_id: this.chatId, from_seq: seq, limit: 1 })).events;
            if (event?.ts && Date.parse(event.ts) <= since) break;
        }
        this.start = { since, seq };
        return seq;
    }
}
