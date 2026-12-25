import type { WorkJob } from '../../../api/engine/work/work.api';
import { isStartRow, startRowId } from '../../../store/chat/temporaryRow';
import { useChatStore, type ChatMessage } from '../../../store/chat/useChatStore';

const clock = (at: Date) => [at.getHours(), at.getMinutes(), at.getSeconds()].map(part => String(part).padStart(2, '0')).join(':');

/**
 * One card per agent in the main chat. From its start to its result it is the start row, live from `work.list`; then the
 * result, where the Engine logged it (`put` in `loggedRows` takes the start row away). A job that ends without a result
 * keeps its start row. What an agent does and writes stands in its own conversation only.
 */
export function drawJobRows(chatId: string, jobs: WorkJob[]): void {
    const { sessions, streamingSessionId } = useChatStore.getState(), session = sessions[chatId];
    // Not between a typed question and the answer that is being written, and not before the saved messages are there
    if (!session || session.hasOlderMessages === undefined || streamingSessionId === chatId) return;
    let rows = session.messages;
    const told = new Set(rows.flatMap(row => row.job && !isStartRow(row) ? [row.job.task_id] : []));
    const over = new Set(rows.flatMap(row => row.job && !isStartRow(row) && row.job.status !== 'input_required' ? [row.job.task_id] : []));
    const known = new Map(jobs.map(job => [job.task_id, job]));
    rows = rows.filter(row => !(row.job && isStartRow(row) && over.has(row.job.task_id)));
    rows = rows.map(row => {
        const job = row.job && known.get(row.job.task_id);
        if (!job || !(isStartRow(row) || row.job!.status === 'input_required')) return row;
        const next = { ...row.job!, ...live(job) };
        return JSON.stringify(next) === JSON.stringify(row.job) ? row : { ...row, job: next };
    });
    // Oldest first, each behind what was said before it began
    for (const job of [...jobs].reverse()) {
        const id = startRowId(job.task_id), date = Date.parse(job.created_at);
        if (told.has(job.task_id) || rows.some(row => row.id === id) || !date) continue;
        const at = rows.findIndex(row => row.date > date);
        // Its place is above the loaded messages
        if (at === 0 && session.hasOlderMessages) continue;
        const row: ChatMessage = { id, sender: 'job', text: '', date, time: clock(new Date(date)), job: { task_id: job.task_id, title: job.title, status: 'working', ...live(job) } };
        rows = [...rows.slice(0, at < 0 ? rows.length : at), row, ...(at < 0 ? [] : rows.slice(at))];
    }
    if (rows.length === session.messages.length && rows.every((row, at) => row === session.messages[at])) return;
    useChatStore.setState(state => state.sessions[chatId]?.messages === session.messages ? { sessions: { ...state.sessions, [chatId]: { ...session, messages: rows } } } : state);
}

const live = (job: WorkJob): Partial<NonNullable<ChatMessage['job']>> => ({
    now: job.status, session_id: job.session_id, ...(job.agent ? { agent: job.agent } : {}), ...(job.agent_name ? { agent_name: job.agent_name } : {}),
    step: job.status === 'working' && job.text ? job.text : undefined, startedAt: Date.parse(job.created_at) || undefined, endedAt: job.ended_at ? Date.parse(job.ended_at) || undefined : undefined,
});
