import React from 'react';
import { Send, Mic, MicOff, X } from '../icon/lucide';
import { Button } from '../button';
import { ChatCallTalkButton } from './ChatCallTalkButton';
import type { ChatCall } from './ChatCallView';
import type { CallSheet } from './useCallSheet';
import { callClickCounts } from './composerSlot';

const round = 'ui-chat-icon flex-shrink-0 transition-colors';
const plain = 'cursor-pointer bg-[var(--bg-tertiary)] text-[var(--text-primary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_10%,var(--bg-tertiary))]';

/** The microphone: on, or off. Off it is filled, because the call waits for it. */
export function ChatCallMicrophone({ call }: { call: ChatCall }) {
    const muted = Boolean(call.muted) || call.phase === 'paused', off = call.phase === 'lost' || call.phase === 'starting', name = muted ? 'Turn the microphone on' : 'Turn the microphone off', Icon = muted ? MicOff : Mic;
    // aria-disabled: a disabled button would lose the keyboard focus
    return <Button variant="bare" type="button" data-call-part data-call-microphone aria-pressed={muted} aria-disabled={off || undefined} title={name} aria-label={name}
        onClick={off ? undefined : muted ? call.onResume : call.onPause}
        className={`${round} ${off ? 'opacity-disabled cursor-not-allowed bg-[var(--bg-tertiary)]' : muted ? 'cursor-pointer bg-[var(--accent-color)] text-[var(--accent-contrast)]' : plain}`}><Icon className="w-4 h-4" /></Button>;
}

/** Ends the call. While there is something to send it is Send, so the row stays two buttons wide. */
export function ChatCallClose({ onEnd, canSend = false, sendDisabled = false, onSend }: { onEnd(): void; canSend?: boolean; sendDisabled?: boolean; onSend?(): void }) {
    // When Send last became End: the second half of a double click on Send ends no call
    const became = React.useRef<{ send: boolean; endAt: number | null }>({ send: canSend, endAt: null });
    React.useLayoutEffect(() => { if (became.current.send !== canSend) became.current = { send: canSend, endAt: canSend ? null : performance.now() }; }, [canSend]);
    const name = canSend ? 'Send message' : 'End call', icon = 'col-start-1 row-start-1 w-4 h-4 transition-[transform,opacity] duration-normal';
    return <Button variant="bare" type="button" data-call-part data-call-close={canSend ? 'send' : 'end'} title={name} aria-label={name} disabled={canSend && sendDisabled}
        onClick={() => { if (canSend) onSend?.(); else if (callClickCounts(performance.now(), became.current.endAt)) onEnd(); }}
        className={`${round} !grid place-items-center ${canSend ? `bg-[var(--accent-color)] text-[var(--accent-contrast)] ${sendDisabled ? 'opacity-disabled cursor-not-allowed' : 'cursor-pointer hover:opacity-90'}`
            : 'cursor-pointer bg-[var(--status-error)]/15 text-[color-mix(in_srgb,var(--status-error)_60%,var(--text-primary))] hover:bg-[var(--status-error)]/25'}`}>
        <X className={`${icon} ${canSend ? 'opacity-0 rotate-90 scale-50' : ''}`} aria-hidden="true" /><Send className={`${icon} ${canSend ? '' : 'opacity-0 translate-y-3 scale-50'}`} aria-hidden="true" />
    </Button>;
}

/** The two buttons of a call at the right end of the message box: microphone (or the talk button) and End, which is Send while there is something to send. */
export function ChatCallButtons({ call, ...send }: { call: ChatCall; canSend?: boolean; sendDisabled?: boolean; onSend?(): void }) {
    const row = React.useRef<HTMLSpanElement>(null);
    React.useLayoutEffect(() => {
        const own = row.current, chat = own?.closest('[data-chat-window]'), focus = (element?: HTMLElement | null) => { if (document.activeElement === document.body) element?.focus({ preventScroll: true }); };
        // Call is gone when the call runs, so the keyboard focus moves on to the microphone, and back to Call at the end
        focus(own?.querySelector<HTMLElement>('[data-call-microphone], [data-call-talk]'));
        return () => { if (own?.contains(document.activeElement)) setTimeout(() => focus(chat?.querySelector<HTMLElement>('[data-composer-call]'))); };
    }, []);
    return <span ref={row} className="flex items-center gap-1.5">
        {call.handsFree || call.muted || call.phase === 'paused' || call.phase === 'starting' ? <ChatCallMicrophone call={call} /> : <ChatCallTalkButton call={call} />}
        <ChatCallClose onEnd={call.onEnd} {...send} />
    </span>;
}

/**
 * The short line that opens the large form: click it, pull it, or press the arrow keys. Under the pointer, with the keyboard on
 * it and while it is held it bends to an arrow that shows the way; that bend is its focus sign.
 */
export function ChatCallGrip({ sheet: { way, held, grip } }: { sheet: CallSheet }) {
    const name = way === 'down' ? 'Make the voice small' : 'Make the voice large';
    // Written out, because the class names are found by reading this file
    const [left, right] = way === 'up'
        ? ['group-hover/grip:-rotate-[24deg] group-focus-visible/grip:-rotate-[24deg] group-data-[held]/grip:-rotate-[24deg]', 'group-hover/grip:rotate-[24deg] group-focus-visible/grip:rotate-[24deg] group-data-[held]/grip:rotate-[24deg]']
        : ['group-hover/grip:rotate-[24deg] group-focus-visible/grip:rotate-[24deg] group-data-[held]/grip:rotate-[24deg]', 'group-hover/grip:-rotate-[24deg] group-focus-visible/grip:-rotate-[24deg] group-data-[held]/grip:-rotate-[24deg]'];
    const half = 'w-[1.4rem] h-1 rounded-full bg-[var(--text-secondary)] transition-[rotate,background-color] duration-normal group-hover/grip:bg-[var(--text-primary)] group-focus-visible/grip:bg-[var(--text-primary)] group-data-[held]/grip:bg-[var(--text-primary)]';
    return <Button variant="bare" type="button" data-call-part data-call-grip={way} data-held={held || undefined} aria-label={name} title={name} {...grip}
        className="group/grip absolute left-1/2 -translate-x-1/2 -top-1.5 w-[4.5rem] h-7 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing !outline-none !shadow-none">
        {/* Moved by half the height of the bend, so the arrow stands where the line stood */}
        <span className={`flex transition-[translate] duration-normal ${way === 'up' ? 'group-hover/grip:-translate-y-1 group-focus-visible/grip:-translate-y-1 group-data-[held]/grip:-translate-y-1' : 'group-hover/grip:translate-y-1 group-focus-visible/grip:translate-y-1 group-data-[held]/grip:translate-y-1'}`}>
            <span className={`${half} origin-right -mr-0.5 ${left}`} /><span className={`${half} origin-left -ml-0.5 ${right}`} />
        </span>
    </Button>;
}
