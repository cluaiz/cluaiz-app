import { chatHistoryApi } from '../../../api/engine/chat/history';
import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import { errorMessage } from '../../../api/client/errors';
import { chatStorageManager } from '../../../services/storage/ChatStorageManager';
import { markSaved, markUnsaved, track } from '../../../store/chat/pendingWrites';
import { temporaryRowId } from '../../../store/chat/temporaryRow';
import { syncIndexToStorage, withSaveError } from '../../../store/chat/sessionStorageSync';
import { useChatStore, type ChatMessage } from '../../../store/chat/useChatStore';

/** A spoken turn whose texts are not in the chat view yet. */
interface Turn {
    said: string;
    /** The answer as far as it is written, by sentence, and the whole one. */
    sentences: string[];
    answer?: string;
    /** Position of the question in the log, once it is in the view. */
    pos?: number;
    /** Nothing more is written. `failed`: there is no answer in the log either. */
    over?: 'ended' | 'failed';
    /** The row that shows the answer until the logged one takes its place. */
    live: string;
}
interface Row { id: string; seq: number; pos: number; role: string; text: string; ts?: string; model?: string }

const TRIES = 10;
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Brings the texts of a call into the chat view. The Engine writes them into the chat's log, and only a logged text is
 * saved. While the answer is written, a row that is never saved shows it; the logged answer takes its place. Which of
 * two ways a chat needs depends on who keeps its view (`sessions.messages`):
 * - only the Engine wrote in it: the view shows the spoken texts by itself, so they are read from there;
 * - the App has saved messages in it: the view shows the App's records only, so the logged message is saved as one,
 *   with an id made from the log's event id. The same turn read again gives the same id, so it is never there twice.
 */
export class SpokenTurns {
    private turns: Turn[] = [];
    /** First event of the log that belongs to this call. */
    private readonly from: Promise<number>;
    private read = 0;
    private running: Promise<void> | null = null;
    private poked = false;

    constructor(private readonly chatId: string) {
        this.from = chatRecordsApi.header(chatId).then(header => (header.last_seq || 0) + 1, () => 1);
    }

    heard(said: string): void { this.turns.push({ said, sentences: [], live: temporaryRowId() }); this.poke(); }
    /** The next sentence of the answer. The same one again changes nothing. */
    wrote(sentence: number, text: string): void {
        const turn = this.turns.at(-1);
        if (!turn || turn.answer !== undefined) return;
        turn.sentences[sentence - 1] = text;
        this.draw(turn);
    }
    answered(answer: string): void {
        const turn = this.turns.at(-1);
        if (!turn || turn.answer !== undefined) return;
        turn.answer = answer;
        this.draw(turn);
        this.poke();
    }
    /** The turn is over, with an answer or without one: a stopped answer is logged a moment later. */
    over(how: 'ended' | 'failed' = 'ended'): void {
        if (!this.turns.length) return;
        for (const turn of this.turns) { turn.over ??= how; this.draw(turn); }
        this.poke();
    }
    /** An answer is being written: a typed message would come between the question and its answer. */
    get writing(): boolean { return this.turns.some(turn => turn.answer === undefined && !turn.over); }

    /** Resolves when nothing that the Engine has logged is missing in the chat view. */
    async settled(): Promise<void> { while (this.running) await this.running; }

    private poke(): void {
        this.poked = true;
        this.running ??= this.follow().finally(() => { this.running = null; });
    }

    /** The log is written beside the events, sometimes a moment after them: looked at again until the rows are there. */
    private async follow(): Promise<void> {
        for (let tries = 0; this.turns.length; tries++) {
            if (this.poked) { this.poked = false; tries = 0; }
            await this.sync().catch(error => { if (tries === TRIES) console.warn('[Call] The spoken texts could not be read:', errorMessage(error)); });
            // The question is there and its answer is still being made
            const making = this.turns.every(turn => turn.pos !== undefined && turn.answer === undefined && !turn.over);
            if (this.poked) continue;
            if (making) return;
            if (tries >= TRIES) {
                for (const turn of this.turns) this.put([], turn.live);
                this.turns = [];
                return;
            }
            await wait(Math.min(1500, 150 * (tries + 1)));
        }
    }

    private async sync(): Promise<void> {
        const page = await chatHistoryApi.getEvents({ session_id: this.chatId, from_seq: Math.max(this.read, await this.from), limit: 5000 });
        const rows = page.events.filter(event => event.kind === 'message').map(event => ({
            id: event.id ?? `seq-${event.seq}`, seq: event.seq, pos: Number(event.pos), role: String(event.role), ts: event.ts,
            text: event.text, model: (event.author as { model?: string } | undefined)?.model,
        }));
        while (this.turns.length) {
            const [turn, next] = this.turns;
            const question = (said: string) => rows.find(row => row.role === 'user' && row.seq >= this.read && (typeof row.text === 'string' ? row.text === said : Boolean(row.text)));
            if (turn.pos === undefined) {
                const asked = question(turn.said);
                if (!asked) {
                    // It never reached the log, and the call went on
                    if (turn.over && next && question(next.said)) { this.turns.shift(); continue; }
                    return;
                }
                await this.show({ ...asked, text: turn.said });
                turn.pos = asked.pos;
                this.draw(turn);
            }
            const reply = rows.find(row => row.pos === turn.pos! + 1 && row.seq >= this.read);
            if (!reply && !(turn.over === 'failed' && turn.answer === undefined)) return;
            // A long text is logged as a reference; the event of the call has it whole
            const text = reply?.role !== 'assistant' ? '' : typeof reply.text === 'string' ? reply.text : turn.answer ?? '';
            if (reply && text) await this.show({ ...reply, text }, turn.live); else this.put([], turn.live);
            if (reply) this.read = reply.role === 'assistant' ? reply.seq + 1 : reply.seq;
            this.turns.shift();
        }
    }

    /** Shows the answer as far as it is written, behind its question. */
    private draw({ pos, answer, sentences, over, live }: Turn): void {
        const text = answer ?? sentences.join('');
        if (pos !== undefined && text) this.put([{ id: live, sender: 'assistant', text, date: Date.now(), time: '', live: answer === undefined && !over }], live);
    }

    /** Puts messages into the chat view, in the place of the row `instead` when it is there. */
    private put(messages: ChatMessage[], instead?: string): void {
        useChatStore.setState(state => {
            const session = state.sessions[this.chatId];
            if (!session) return state;
            const at = session.messages.findIndex(item => item.id === instead), fresh = messages.filter(message => message.id === instead || !session.messages.some(item => item.id === message.id));
            if (at < 0 && !fresh.length) return state;
            const next = [...session.messages];
            next.splice(at < 0 ? next.length : at, at < 0 ? 0 : 1, ...fresh);
            return { sessions: { ...state.sessions, [this.chatId]: { ...session, updatedAt: Date.now(), messages: next } } };
        });
    }

    /** Shows a logged message, and saves it when the App keeps this chat's view. */
    private async show(row: Row, instead?: string): Promise<void> {
        const { messages } = await chatRecordsApi.messages(this.chatId, 20);
        const own = messages.find(message => message.id === `engine-message:${row.pos}` && message.text === row.text);
        const at = new Date(row.ts ?? Date.now()), id = `voice-${row.id}`;
        const message: ChatMessage = own ?? { id, sender: row.role as 'user' | 'assistant', text: row.text, date: at.getTime(),
            time: [at.getHours(), at.getMinutes(), at.getSeconds()].map(part => String(part).padStart(2, '0')).join(':'), ...(row.model ? { model: row.model } : {}) };
        this.put([message], instead);
        if (!own && !messages.some(item => item.id === id)) await track(this.chatId, chatStorageManager.saveMessages(this.chatId, [message])
            .then(() => markSaved(this.chatId, id), error => {
                markUnsaved(this.chatId, message);
                useChatStore.setState(state => { const next = withSaveError(state.saveErrors, this.chatId, errorMessage(error)); return next ? { saveErrors: next } : state; });
            }));
        const { sessions, activeSessionId } = useChatStore.getState();
        syncIndexToStorage(sessions, activeSessionId);
    }
}
