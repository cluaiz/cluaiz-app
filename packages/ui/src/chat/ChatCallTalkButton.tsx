import React from 'react';
import { Mic } from '../icon/lucide';
import { Button } from '../button';
import type { ChatCall, ChatCallPhase } from './ChatCallView';

/** A press shorter than this starts a recording that the next press sends; a longer one sends on release (as VoicePill). */
export const TALK_HOLD_MS = 300;

/** What the end of a press does: a long press sends, the second short press sends, the first short press keeps recording. */
export const talkRelease = (heldMs: number, wasRecording: boolean): 'send' | 'keep' =>
    wasRecording || heldMs >= TALK_HOLD_MS ? 'send' : 'keep';

const BUSY: ChatCallPhase[] = ['transcribing', 'thinking', 'voicing', 'speaking'];
const OFF: ChatCallPhase[] = ['paused', 'lost'];

/** The talk button of a running call: hold it, or press once to start and once to send. A hands-free call has a microphone in its place. */
export function ChatCallTalkButton({ call }: { call: ChatCall }) {
    const press = React.useRef<{ at: number; recording: boolean } | null>(null);
    const phase = call.phase ?? 'ready';
    const recording = phase === 'listening', busy = BUSY.includes(phase), off = OFF.includes(phase) || !call.onTalk;
    const label = recording ? 'Release to send' : busy ? 'Hold to interrupt' : 'Hold to talk';
    const start = () => { if (!recording) call.onTalk?.('start'); };
    return <Button variant="bare" type="button" data-call-part data-call-talk disabled={off} title={`${label}, or press once to ${recording ? 'send' : 'start and once to send'}`} aria-label={label}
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
            className={`flex items-center justify-center gap-sm flex-shrink-0 select-none touch-none rounded-full h-[var(--control-h-sm)] w-[var(--control-h-sm)] transition-colors ${recording
                ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)]' : 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'} ${off ? 'opacity-disabled cursor-not-allowed' : 'cursor-pointer hover:opacity-90'}`}>
            <Mic className="w-4 h-4" />
        </Button>;
}
