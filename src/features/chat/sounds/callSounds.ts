import type { ChatCallNote, ChatCallPhase, ChatJob } from '@cluaiz/ui/chat';

/** The moments that have a sound, the most important first. */
const RANK = ['failed', 'asks', 'call-end', 'call-start', 'microphone-off', 'microphone-on', 'agent-done', 'agent-start'] as const;
export type CallMoment = typeof RANK[number];

/** What the sounds are made from: the call and the agents as the chat shows them. */
export interface CallScene {
    chatId: string | null;
    phase: ChatCallPhase | null;
    note?: ChatCallNote | null;
    /** The microphone is off, whatever the call does. */
    muted?: boolean;
    jobs: Pick<ChatJob, 'id' | 'status' | 'startedAt'>[];
}

/** Moments this close together give one sound (ms). */
const TOGETHER = 150;
/** Good news that had to wait longer than this is no news any more (ms). A question or a failure waits as long as it needs. */
const STALE = 8000;
/** An agent that is seen for the first time began now, when it is not older than this (ms); the others were there when the chat opened. */
const FRESH = 5000;
/** Somebody talks: a sound would lie over the answer, or in the recording. */
const TALKING: (ChatCallPhase | null)[] = ['listening', 'speaking'];

const silent = ({ phase, muted }: CallScene) => muted || phase === 'paused';

const inCall = (phase: ChatCallPhase | null) => Boolean(phase) && !['starting', 'blocked', 'ended'].includes(phase!);

/** What happened between two pictures of the same chat. */
export function momentsBetween(before: CallScene, now: CallScene, time: number): CallMoment[] {
    const found: CallMoment[] = [], was = inCall(before.phase), is = inCall(now.phase);
    const failed = now.note?.failed && (!before.note?.failed || before.note.title !== now.note.title);
    if (failed || (now.phase !== before.phase && (now.phase === 'blocked' || now.phase === 'lost'))) found.push('failed');
    else if (is && !was) found.push('call-start');
    else if (was && !is) found.push('call-end');
    else if (silent(now) && !silent(before) && before.phase !== 'lost') found.push('microphone-off');
    else if (silent(before) && is && !silent(now) && now.phase !== 'lost') found.push('microphone-on');
    for (const job of now.jobs) {
        const old = before.jobs.find(item => item.id === job.id)?.status;
        if (old === job.status || (!old && !(time - (job.startedAt ?? 0) < FRESH))) continue;
        if (job.status === 'waiting') found.push('asks');
        else if (job.status === 'done') found.push('agent-done');
        else if (job.status === 'failed') found.push('failed');
        else if (job.status === 'working' && !old) found.push('agent-start');
    }
    return found;
}

/** Turns what happens in a call and with its agents into few sounds: one for several moments, none while somebody talks. */
export class CallSounds {
    private scene: CallScene | null = null;
    private waiting: { moment: CallMoment; at: number }[] = [];
    private timer: ReturnType<typeof setTimeout> | undefined;

    constructor(private readonly play: (moment: CallMoment) => void) {}

    see(scene: CallScene): void {
        const before = this.scene, at = Date.now();
        this.scene = scene;
        if (!before) return;
        // Another chat; a new chat that gets its id from its own call is the same one
        if (before.chatId !== scene.chatId && before.chatId !== null) { this.waiting = []; return; }
        this.waiting.push(...momentsBetween(before, scene, at).map(moment => ({ moment, at })));
        if (this.waiting.length && !this.timer) this.timer = setTimeout(() => this.sound(), TOGETHER);
    }

    stop(): void { clearTimeout(this.timer); this.timer = undefined; this.waiting = []; this.scene = null; }

    private sound(): void {
        this.timer = undefined;
        // The next change of the phase asks again
        if (TALKING.includes(this.scene?.phase ?? null)) return;
        const now = Date.now(), live = this.waiting.filter(({ moment, at }) => moment === 'failed' || moment === 'asks' || now - at < STALE);
        this.waiting = [];
        const first = RANK.find(moment => live.some(item => item.moment === moment));
        if (first) this.play(first);
    }
}
