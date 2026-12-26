import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import { errorMessage } from '../../../api/client/errors';
import { isTransient } from './openCall';
import { put, readLog, show, telling, textOf as storedText, toMessage, type LoggedRow } from './loggedRows';
import type { OpenArtifact } from '../../../store/chat/useArtifactStore';
import { answerEnded, openWhileAsking } from '../../../store/chat/answerEnd';
import { temporaryRowId } from '../../../store/chat/temporaryRow';
import { useChatStore, type ChatMessage } from '../../../store/chat/useChatStore';

/** A spoken turn whose texts are not in the chat view yet. */
interface Turn {
    said: string;
    /** The row that shows the question until the logged one takes its place. */
    asked: string;
    /** The page or document that was open beside the chat when the user asked. */
    open?: OpenArtifact | null;
    /** The report of a job instead of a question: the job's result stands in the log where a question stands. */
    job?: { task: string; status?: string; /** The row that shows the result until the turn is certain. */ id: string; /** The logged result. */ row?: LoggedRow & { text: string } };
    /** The voice spoke by itself. The Engine logs that with the next question or at the end of the call, so it waits beside the other turns. */
    own?: boolean;
    /** The user has heard some of it, or it has ended by itself. Until then the Engine may take a report back. */
    certain?: boolean;
    /** The answer as far as it is written, by sentence, and the whole one. */
    sentences: string[];
    /** What is written behind that many sentences. */
    writing?: { after: number; text: string };
    answer?: string;
    /** Position of the question in the log, once it is in the view. */
    pos?: number;
    /** Nothing more is written. `failed`: there is no answer in the log either. `stopped`: it was cut off. */
    over?: TurnEnd;
    /** The row that shows the answer until the logged one takes its place. */
    live: string;
    /** The logged answer has taken that place: nothing draws the row again. */
    placed?: boolean;
}
export type TurnEnd = 'ended' | 'failed' | 'stopped';

/** Looks at the log after the end of a turn, together about 8 s. */
const TRIES = 10;
/** Looks after a report was cut off, about 2 s: the Engine takes it back when nothing of it was heard. */
const BACK_TRIES = 5;
/** The words of an answer are drawn this often at most: each time draws the chat, and nobody reads faster. */
const DRAW_MS = 80;
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const liveRow = (id: string, sender: 'user' | 'assistant', text: string): ChatMessage => ({ id, sender, text, date: Date.now(), time: '' });

/**
 * Brings the texts of a call into the chat view. The Engine writes them into the chat's log, and only a logged text is
 * saved. While the answer is written, a row that is never saved shows it; the logged answer takes its place. Which of
 * two ways a chat needs depends on who keeps its view (`sessions.messages`):
 * - only the Engine wrote in it: the view shows the spoken texts by itself, so they are read from there;
 * - the App has saved messages in it: the view shows the App's records only, so the logged message is saved as one,
 *   with an id made from the log's event id. The same turn read again gives the same id, so it is never there twice.
 *
 * A report of a job is a turn as well: the job's result, then what was said about it. The Engine takes both out of the
 * log when the user cuts the report off before any of it was heard, and tells it again later. So both are only shown
 * until it is certain that they stay, and saved then.
 */
export class SpokenTurns {
    private turns: Turn[] = [];
    /** First event of the log that belongs to this call. */
    private readonly from: Promise<number>;
    private read = 0;
    private running: Promise<void> | null = null;
    private poked = false;
    /** Looks in a row that the Engine did not answer. */
    private away = 0;
    private ended = false;
    /** When an answer was drawn last, and the words that wait for the next time. */
    private drew = 0;
    private due: ReturnType<typeof setTimeout> | undefined;
    /** Rows of the log that show what the voice said by itself: the same words can be said twice. */
    private readonly own = new Set<string>();
    /** Questions that were cut off and were not in the log when nothing waited for them any more. The Engine may still put them before the next one. */
    private unlogged: string[] = [];
    /** Ends the wait for the next look. */
    private wake = () => {};
    /** The row with the words of the user while the user talks. */
    private hearingRow: string | null = null;
    private hears = '';

    /** `marked`: the row that shows the answer of the turn that runs now; its spoken word is marked. */
    constructor(readonly chatId: string, private readonly marked: (row: string) => void = () => {}) {
        this.from = chatRecordsApi.header(chatId).then(header => (header.last_seq || 0) + 1, () => 1);
    }

    /** What was understood until now of what the user says; empty: it is dropped. */
    hearing(text: string): void {
        if (text ? this.hearingRow && text === this.hears : !this.hearingRow) return;
        this.hears = text;
        const row = this.hearingRow ??= temporaryRowId();
        put(this.chatId, text ? [liveRow(row, 'user', text)] : [], row);
        if (!text) this.hearingRow = null;
    }

    /** The words that are shown and were not sent, once: their row goes. */
    takeUnsent(): string {
        const words = this.hearingRow ? this.hears.trim() : '';
        this.hearing('');
        return words;
    }

    heard(said: string): void {
        this.hearing(said);
        const asked = this.hearingRow ?? temporaryRowId();
        this.hearingRow = null;
        this.turns.push({ said, asked, open: openWhileAsking(this.chatId), sentences: [], live: temporaryRowId() });
        this.poke();
    }
    /** An agent's result is told now. */
    report(task: string, status?: string): void {
        telling.add(task);
        this.turns.push({ said: '', asked: '', job: { task, status, id: temporaryRowId() }, sentences: [], live: temporaryRowId() });
        this.poke();
    }
    /** The voice speaks without a question. */
    says(): void { this.turns.push({ said: '', asked: '', own: true, sentences: [], live: temporaryRowId() }); }
    /** Some of the report was heard. */
    told(): void {
        const turn = [...this.turns].reverse().find(turn => turn.job);
        if (turn && !turn.over && !turn.certain) { turn.certain = true; this.poke(); }
    }
    /** The next sentence of the answer. The same one again changes nothing. */
    wrote(sentence: number, text: string): void {
        const turn = this.turns.at(-1);
        if (!turn || turn.answer !== undefined) return;
        this.goesOn(turn);
        turn.sentences[sentence - 1] = text;
        this.draw(turn);
    }
    /** What is written behind the sentences, as far as it is there. */
    writes(after: number, text: string): void {
        const turn = this.turns.at(-1);
        if (!turn || turn.answer !== undefined || after < turn.sentences.length) return;
        this.goesOn(turn);
        turn.writing = { after, text };
        // A report stands behind its result, which is in the log by now
        if (turn.job && turn.pos === undefined) this.poke();
        const left = this.drew + DRAW_MS - performance.now();
        if (left <= 0) this.draw(turn); else this.due ??= setTimeout(() => { this.due = undefined; this.draw(turn); }, left);
    }
    answered(answer: string): void {
        const turn = this.turns.at(-1);
        if (!turn || turn.answer !== undefined) return;
        this.goesOn(turn);
        turn.answer = answer;
        this.draw(turn);
        this.poke();
    }
    /** It was cut off, but only by a noise: the Engine answers its question after all, and tells nothing of the noise. */
    private goesOn(turn: Turn): void { if (turn.over === 'stopped' && turn.pos === undefined && !this.ended) turn.over = undefined; }
    /** The turn is over, with an answer or without one: a stopped answer is logged a moment later. */
    over(how: TurnEnd = 'ended'): void {
        if (!this.turns.length) return;
        for (const turn of this.turns) { turn.over ??= how; turn.certain ||= turn.over !== 'stopped'; this.draw(turn); }
        this.poke();
    }
    /** The call is over: what the voice said by itself is in the log now, or never will be. */
    end(): void { this.ended = true; this.over('stopped'); }
    /** An answer is being written: a typed message would come between the question and its answer. */
    get writing(): boolean { return this.turns.some(turn => turn.answer === undefined && !turn.over); }

    /** Resolves when nothing that the Engine has logged is missing in the chat view, or the Engine does not answer. */
    async settled(): Promise<void> {
        // A message is typed behind the report now, so the report stays
        for (const turn of this.turns) if (turn.job && !turn.over && !turn.certain && turn.answer !== undefined) { turn.certain = true; this.poke(); }
        while (this.running && this.away < 2) await Promise.race([this.running, wait(200)]);
    }

    /** Saves the pages and documents of a spoken answer, once its logged row is in the chat. */
    private keep(id: string, asked: Turn['open']): void {
        setTimeout(() => answerEnded(this.chatId, id, asked));
    }

    private poke(): void {
        this.poked = true;
        this.wake();
        this.running ??= this.follow().finally(() => { this.running = null; });
    }

    /**
     * The log is written beside the events, sometimes a moment after them: looked at again until the rows are there.
     * The question is logged when the chat model has loaded, which can take minutes, so the tries count from the end of
     * the turn. Looks that the Engine does not answer do not count: what was written stays while it is away.
     */
    private async follow(): Promise<void> {
        for (let tries = 0, looks = 0; this.turns.some(turn => !turn.own || this.ended); looks++) {
            if (this.poked) { this.poked = false; tries = looks = 0; }
            await this.sync().then(() => { this.away = 0; }, error => {
                this.away = isTransient(error) ? this.away + 1 : 0;
                if (tries === TRIES) console.warn('[Call] The spoken texts could not be read:', errorMessage(error));
            });
            // The question is there and its answer is still being made, or a report still being told
            const asked = this.asked(), making = !this.ended && asked.every(turn => turn.pos !== undefined && !turn.over && (turn.answer === undefined || Boolean(turn.job && !turn.certain)));
            if (this.poked) continue;
            if (making) return;
            const typed = useChatStore.getState().streamingSessionId === this.chatId;
            if (!this.away && !typed && this.turns.every(turn => turn.over) && ++tries > TRIES) {
                for (const turn of [...this.turns]) this.leave(turn);
                return;
            }
            // The Engine has not taken it back, so it stays; one that never reached the log is told later
            if (tries > BACK_TRIES) for (const turn of this.turns) if (turn.job) turn.certain = true;
            if (tries > BACK_TRIES && asked[0]?.job && asked[0].pos === undefined) this.leave(asked[0]);
            if (tries > BACK_TRIES && !asked.length) for (const turn of [...this.turns]) this.leave(turn);
            await Promise.race([wait(Math.min(this.away ? 5000 : 1500, 150 * (looks + 1))), new Promise<void>(done => { this.wake = done; })]);
        }
    }

    private async sync(): Promise<void> {
        // The rows of a typed answer that is being written are the last ones: nothing is put between them
        if (useChatStore.getState().streamingSessionId === this.chatId) return;
        const { rows } = await readLog(this.chatId, Math.max(this.read, await this.from));
        for (const turn of this.turns.filter(turn => turn.own)) {
            const text = this.textOf(turn), row = text && rows.find(row => row.said && !row.gone && !this.own.has(row.id) && row.seq >= this.read && typeof row.text === 'string' && (row.text === text || (turn.over === 'stopped' && row.text && text.startsWith(row.text.trim()))));
            if (!row) continue;
            this.own.add(row.id);
            await show(this.chatId, { ...row, text: row.text as string }, turn.live, id => { turn.placed = true; this.keep(id, turn.open); }, this.behind(turn));
            this.leave(turn);
        }
        for (;;) {
            let [turn] = this.asked();
            if (!turn) return;
            const isOf = (row: LoggedRow, job: NonNullable<Turn['job']>) => row.job?.task_id === job.task && (!job.status || row.job.status === job.status);
            const question = ({ job }: Turn, said: string) => rows.find(row => !row.gone && row.seq >= this.read && (job ? isOf(row, job)
                : row.role === 'user' && !row.job && (typeof row.text === 'string' ? row.text === said : Boolean(row.text))));
            const taken = turn.job;
            if (taken && turn.over && rows.some(row => row.gone && (taken.row ? row.id === taken.row.id : isOf(row, taken))) && !question(turn, '')) { this.leave(turn); continue; }
            if (turn.pos === undefined) {
                const found = this.logged(question);
                if (!found) return;
                const { row: asked, said, turns } = found;
                // What stands before it never reached the log, and the call went on
                for (const before of this.asked()) { if (before === turns[0]) break; this.leave(before); }
                turn = this.merge(turns, said);
                this.unlogged = [];
                const job = turn.job;
                if (job) {
                    job.row = { ...asked, text: await storedText(this.chatId, asked.text, asked.job!.title) };
                    put(this.chatId, [toMessage(job.row, job.id)], job.id);
                } else await show(this.chatId, { ...asked, text: turn.said }, turn.asked);
                turn.pos = asked.pos;
                this.draw(turn);
            }
            const { job } = turn, reply = rows.find(row => !row.gone && row.pos === turn.pos! + 1 && row.seq >= this.read);
            if (!reply && !(turn.over === 'failed' && turn.answer === undefined)) return;
            if (job) {
                // The next question stands behind it in the log, so it was not taken back
                if (!turn.certain && !(turn.over && this.logged(question, 1))) return;
                await show(this.chatId, job.row!, job.id);
            }
            const text = reply?.role === 'assistant' ? await this.answerOf(reply.text, turn) : '';
            if (reply && text) await show(this.chatId, { ...reply, text }, turn.live, id => { turn.placed = true; if (this.isNow(turn)) this.marked(id); this.keep(id, turn.open); }, this.behind(turn));
            if (reply) this.read = reply.role === 'assistant' ? reply.seq + 1 : reply.seq;
            this.leave(turn);
        }
    }

    /** The turns that stand in the log in their order: a question or a result, and what was said to it. */
    private asked = (): Turn[] => this.turns.filter(turn => !turn.own);

    /**
     * The first question of the log that belongs to turns from number `from` on, and those turns: they are more than one
     * when the user went on before the chat had the first words. The Engine asks them as one question, joined by a space.
     */
    private logged(question: (turn: Turn, said: string) => LoggedRow | undefined, from = 0): { row: LoggedRow; said: string; turns: Turn[] } | undefined {
        const asked = this.asked();
        let first: { row: LoggedRow; said: string; turns: Turn[] } | undefined;
        for (let at = from; at < asked.length && (at === from || asked[at - 1].over); at++) {
            for (let to = at + 1; to <= asked.length; to++) {
                const turns = asked.slice(at, to), known = turns.map(turn => turn.said);
                if (to > at + 1 && (turns.some(turn => turn.job) || !turns.at(-2)!.over)) break;
                for (let before = 0; before <= (at || turns[0].job ? 0 : this.unlogged.length); before++) {
                    const said = [...this.unlogged.slice(this.unlogged.length - before), ...known].join(' '), row = question(turns[0], said);
                    if (row && (!first || row.seq < first.row.seq)) first = { row, said, turns };
                }
            }
        }
        return first;
    }

    /** Several turns that are one question in the log. The last one stays: its answer is the one that comes. */
    private merge(turns: Turn[], said: string): Turn {
        const turn = turns.at(-1)!;
        if (turn.job) return turn;
        if (turns.length > 1) {
            put(this.chatId, [liveRow(turns[0].asked, 'user', said)], turns[0].asked);
            put(this.chatId, [], turn.asked);
            turn.asked = turns[0].asked;
            turns[0].asked = '';
            for (const part of turns.slice(0, -1)) this.leave(part, true);
        }
        turn.said = said;
        return turn;
    }

    /** The turn is done with: what is only shown of it goes away. */
    private leave(turn: Turn, merged = false): void {
        if (!merged && turn.said && turn.pos === undefined && turn.over === 'stopped') this.unlogged.push(turn.said);
        this.turns = this.turns.filter(item => item !== turn);
        turn.placed = true;
        put(this.chatId, [], turn.live);
        if (turn.asked) put(this.chatId, [], turn.asked);
        if (turn.job) { put(this.chatId, [], turn.job.id); telling.delete(turn.job.task); }
    }

    /** A text over 8 KB is logged as a reference. The event of the call has a whole answer, but not a stopped one. */
    private answerOf = async (logged: unknown, { answer, sentences }: Turn): Promise<string> =>
        typeof logged !== 'string' && answer !== undefined ? answer : storedText(this.chatId, logged, sentences.join(''));

    /** Shows the answer as far as it is written, behind its question. */
    private draw(turn: Turn): void {
        const { job, pos, answer, over, live, placed } = turn;
        if (placed || (job && pos === undefined)) return;
        const text = this.textOf(turn);
        if (!text) return;
        if (this.isNow(turn)) this.marked(live);
        this.drew = performance.now();
        put(this.chatId, [{ ...liveRow(live, 'assistant', text), live: answer === undefined && !over }], live, this.behind(turn));
    }

    private textOf = ({ answer, sentences, writing }: Turn): string => answer ?? sentences.join('') + (writing && writing.after >= sentences.length ? writing.text : '');
    private isNow = (turn: Turn): boolean => turn === this.turns.at(-1) && !turn.over;
    /** The first row of what came after a turn. */
    private behind = (turn: Turn): string | undefined => {
        const next = this.turns[this.turns.indexOf(turn) + 1];
        return next ? next.asked || next.job?.id : this.hearingRow ?? undefined;
    };
}
