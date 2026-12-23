import React from 'react';
import { Mic, Square } from '../icon/lucide';
import { Button } from '../button';
import type { ChatCall, ChatCallPhase } from './ChatCallStrip';

/** A press shorter than this starts a recording that the next press sends; a longer one sends on release (as VoicePill). */
export const TALK_HOLD_MS = 300;

/** What the end of a press does: a long press sends, the second short press sends, the first short press keeps recording. */
export const talkRelease = (heldMs: number, wasRecording: boolean): 'send' | 'keep' =>
    wasRecording || heldMs >= TALK_HOLD_MS ? 'send' : 'keep';

const BUSY: ChatCallPhase[] = ['transcribing', 'thinking', 'voicing', 'speaking'];
const OFF: ChatCallPhase[] = ['paused', 'lost'];

/**
 * The talk button of a running call, in the place of the round Call button: hold it, or press once to start and once
 * to send. While an answer is made or spoken a Stop button sits beside it. `compact` (text is typed) is a round, quiet
 * microphone, because Send has the accent then.
 */
export function ChatCallTalkButton({ call, compact = false }: { call: ChatCall; compact?: boolean }) {
    const press = React.useRef<{ at: number; recording: boolean } | null>(null);
    const phase = call.phase ?? 'ready';
    const recording = phase === 'listening', busy = BUSY.includes(phase), off = OFF.includes(phase) || !call.onTalk;
    const label = recording ? 'Release to send' : busy ? 'Hold to interrupt' : 'Hold to talk';
    const start = () => { if (!recording) call.onTalk?.('start'); };
    return <div className="flex items-center gap-1.5">
        {busy && call.onStopTurn && <Button variant="bare" type="button" onClick={call.onStopTurn} title="Stop the answer" aria-label="Stop the answer"
            className="ui-chat-icon flex-shrink-0 bg-[var(--bg-tertiary)] text-[var(--text-primary)] cursor-pointer hover:opacity-90"><Square className="w-3 h-3 fill-current" /></Button>}
        <Button variant="bare" type="button" disabled={off} title={label} aria-label={label} aria-pressed={recording}
            onPointerDown={event => {
                if (event.button !== 0) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                press.current = { at: performance.now(), recording };
                start();
            }}
            onPointerUp={() => {
                const held = press.current;
                press.current = null;
                if (held && talkRelease(performance.now() - held.at, held.recording) === 'send') call.onTalk?.('send');
            }}
            onPointerCancel={() => { if (press.current) call.onTalk?.('cancel'); press.current = null; }}
            onKeyDown={event => { if (event.repeat) event.preventDefault(); }}
            // A click without a pointer (Enter, Space, a screen reader): once to start, once to send
            onClick={event => { if (event.detail === 0) { if (recording) call.onTalk?.('send'); else start(); } }}
            className={`flex items-center justify-center gap-sm flex-shrink-0 select-none touch-none rounded-full h-[var(--control-h-sm)] text-sm font-medium transition-colors ${compact
                ? 'w-[var(--control-h-sm)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                : 'px-md @lg/chat:min-w-[10rem] bg-[var(--accent-color)] text-[var(--accent-contrast)]'} ${recording ? 'ring-2 ring-[var(--accent-color)]/40 ring-offset-0' : ''} ${off ? 'opacity-disabled cursor-not-allowed' : 'cursor-pointer hover:opacity-90'}`}>
            <Mic className="w-4 h-4" />
            {!compact && <><span className="hidden @lg/chat:inline">{label}</span><span className="@lg/chat:hidden">{recording ? 'Send' : 'Talk'}</span></>}
        </Button>
    </div>;
}
