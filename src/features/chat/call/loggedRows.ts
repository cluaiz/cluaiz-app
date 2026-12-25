import { chatHistoryApi } from '../../../api/engine/chat/history';
import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import { errorMessage } from '../../../api/client/errors';
import { chatStorageManager } from '../../../services/storage/ChatStorageManager';
import { markSaved, markUnsaved, track } from '../../../store/chat/pendingWrites';
import { isTemporaryRow, startRowId, takeRow } from '../../../store/chat/temporaryRow';
import { syncIndexToStorage, withSaveError } from '../../../store/chat/sessionStorageSync';
import { useChatStore, type ChatMessage } from '../../../store/chat/useChatStore';

/** A message of the chat's log. */
export interface LoggedRow {
    id: string;
    seq: number;
    pos: number;
    role: string;
    /** A string, or `{blob}` for a text over 8 KB. */
    text: unknown;
    ts?: string;
    model?: string;
    /** Set: the result of this job, in the place of a question. */
    job?: ChatMessage['job'];
    /** The voice said it by itself: there is no question before it. */
    said?: boolean;
    /** The Engine took it back later. */
    gone?: boolean;
}

/** Jobs whose report is told in a call now: the call brings their rows into the chat. */
export const telling = new Set<string>();

/** One job can stand in a chat twice: when it asks for an approval, and with its result. */
export const jobRowKey = ({ task_id, status }: { task_id: string; status: string }): string => `${task_id} ${status}`;

const jobOf = (value: unknown): ChatMessage['job'] => {
    const job = value as Record<string, unknown> | null | undefined;
    const text = (name: string) => typeof job?.[name] === 'string' ? { [name]: job[name] as string } : {};
    return typeof job?.task_id === 'string' ? { task_id: job.task_id, title: String(job.title ?? 'Agent'), status: String(job.status ?? 'completed'), ...text('agent'), ...text('agent_name'), ...text('session_id') } : undefined;
};

/** The messages of the log from an event on, and when the App last saved or deleted a row of a job (`records`: `jobRowKey` to event number). */
export async function readLog(chatId: string, from: number): Promise<{ rows: LoggedRow[]; records: Map<string, number> }> {
    const rows: LoggedRow[] = [], records = new Map<string, number>(), jobs = new Map<string, string>();
    for (let next: number | null = from; next;) {
        const page = await chatHistoryApi.getEvents({ session_id: chatId, from_seq: next, limit: 5000 });
        for (const event of page.events) {
            if (event.kind === 'message') rows.push({ id: event.id ?? `seq-${event.seq}`, seq: event.seq, pos: Number(event.pos), role: String(event.role), ts: event.ts,
                text: event.text, model: (event.author as { model?: string } | undefined)?.model || undefined, job: jobOf(event.job), said: Boolean(event.said) });
            else if (event.kind === 'message.retracted') {
                const row = [...rows].reverse().find(item => event.retracts === undefined ? item.pos === event.pos : item.id === event.retracts);
                if (row) row.gone = true;
            } else if (event.kind === 'app.message' || event.kind === 'app.message.deleted') {
                const id = String(event.msg_id), job = jobOf((event.message as ChatMessage | undefined)?.job), key = job ? jobRowKey(job) : jobs.get(id);
                if (key) { jobs.set(id, key); records.set(key, event.seq); }
            }
        }
        next = page.next_from_seq !== null && page.next_from_seq > next ? page.next_from_seq : null;
    }
    return { rows, records };
}

/** The text of a logged message; one that is kept beside the log and cannot be read is `instead`. */
export async function textOf(chatId: string, logged: unknown, instead: string): Promise<string> {
    if (typeof logged === 'string') return logged;
    try {
        const { base64 } = await chatRecordsApi.getBlob(chatId, (logged as { blob: string }).blob);
        return new TextDecoder().decode(Uint8Array.from(atob(base64), char => char.charCodeAt(0)));
    } catch { return instead; }
}

/** Puts messages into the chat view: in the place of the row `instead` when it is there, else before the row `before`, else at the end. */
export function put(chatId: string, messages: ChatMessage[], instead?: string, before?: string): void {
    // A result takes the place of the card that said that the agent works
    const over = new Set(messages.flatMap(({ job, id }) => job && job.status !== 'input_required' && id !== startRowId(job.task_id) ? [startRowId(job.task_id)] : []));
    useChatStore.setState(state => {
        const session = state.sessions[chatId];
        if (!session) return state;
        const rows = over.size ? session.messages.filter(item => !over.has(item.id)) : session.messages;
        const at = rows.findIndex(item => item.id === instead), fresh = messages.filter(message => message.id === instead || !rows.some(item => item.id === message.id));
        if (at < 0 && !fresh.length && rows.length === session.messages.length) return state;
        if (at >= 0 && fresh.length) takeRow(fresh[0].id, instead!);
        const next = [...rows];
        const behind = at < 0 ? next.findIndex(item => item.id === before) : at;
        next.splice(behind < 0 ? next.length : behind, at < 0 ? 0 : 1, ...fresh);
        return { sessions: { ...state.sessions, [chatId]: { ...session, updatedAt: Date.now(), messages: next } } };
    });
}

/** A logged message as a message of the App. */
export function toMessage(row: LoggedRow & { text: string }, id = `voice-${row.id}`): ChatMessage {
    const at = new Date(row.ts ?? Date.now());
    return { id, sender: row.job ? 'job' : row.role as 'user' | 'assistant', text: row.text, date: at.getTime(),
        time: [at.getHours(), at.getMinutes(), at.getSeconds()].map(part => String(part).padStart(2, '0')).join(':'),
        ...(row.model ? { model: row.model } : {}), ...(row.job ? { job: row.job } : {}) };
}

/**
 * Shows a logged message, in the place of the row `instead` when there is one, and saves it when the App keeps this
 * chat's view. A result has one row: an earlier one, whose report the Engine took back, goes away. `placing` runs
 * just before the row is drawn, with its id.
 */
export async function show(chatId: string, row: LoggedRow & { text: string }, instead?: string, placing?: (id: string) => void, before?: string): Promise<void> {
    const { messages } = await chatRecordsApi.messages(chatId, 20);
    // The Engine shows a result without its first line, which is for the model: the job and its state say that it is the same one
    const own = messages.find(message => message.id === `engine-message:${row.pos}` && (row.job && message.job ? jobRowKey(message.job) === jobRowKey(row.job) : message.text === row.text));
    const message = own ? { ...own, ...(row.job ? { sender: 'job' as const, job: row.job, text: row.text } : {}) } : toMessage(row);
    placing?.(message.id);
    if (row.job) dropEarlier(chatId, jobRowKey(row.job), message.id, Boolean(own));
    put(chatId, [message], instead, before);
    if (!own && !messages.some(item => item.id === message.id)) await track(chatId, chatStorageManager.saveMessages(chatId, [message])
        .then(() => markSaved(chatId, message.id), error => {
            markUnsaved(chatId, message);
            useChatStore.setState(state => { const next = withSaveError(state.saveErrors, chatId, errorMessage(error)); return next ? { saveErrors: next } : state; });
        }));
    const { sessions, activeSessionId } = useChatStore.getState();
    syncIndexToStorage(sessions, activeSessionId);
}

/** `inEngine`: the Engine keeps this view and has dropped the row itself. */
function dropEarlier(chatId: string, key: string, id: string, inEngine: boolean): void {
    const rows = useChatStore.getState().sessions[chatId]?.messages ?? [];
    const at = rows.findIndex(item => item.job && jobRowKey(item.job) === key && item.id !== id && !isTemporaryRow(item));
    if (at < 0) return;
    // What was said about it stands right behind it
    const said = rows[at + 1]?.sender === 'assistant' && /^(voice|engine-message)/.test(rows[at + 1].id) && !isTemporaryRow(rows[at + 1]);
    if (inEngine) { put(chatId, [], rows[at].id); if (said) put(chatId, [], rows[at + 1].id); }
    else useChatStore.getState().deleteMessages(chatId, said ? [at, at + 1] : [at]);
}
