import { useEffect, useRef } from 'react';
import { TALK_HOLD_MS, isCallRunning, talkRelease, type ChatCall } from '@cluaiz/ui/chat';
import { DICTATION_SHORTCUT, useShortcutStore } from '../../../store/ui/useShortcutStore';

const MODIFIERS: Record<string, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'> = { Control: 'ctrlKey', Alt: 'altKey', Shift: 'shiftKey', Meta: 'metaKey' };

/**
 * The dictation shortcut inside a hands-free call turns the microphone off and on. In a call with a talk button it
 * works as that button: hold it, or press it once to start and once to send.
 * Escape drops the recording, or stops the answer.
 */
export function useCallKeys(call: ChatCall): void {
    const live = useRef(call);
    live.current = call;
    const running = isCallRunning(call.phase);
    useEffect(() => {
        if (!running) return;
        let press: { at: number; recording: boolean } | null = null;
        const down = (event: Event) => {
            if (event.defaultPrevented) return;
            event.preventDefault();
            if (press || (event as CustomEvent<{ repeat: boolean }>).detail?.repeat) return;
            const { handsFree, phase, muted, onPause, onResume } = live.current;
            if (handsFree) { if (muted || phase === 'paused') onResume?.(); else onPause?.(); return; }
            press = { at: performance.now(), recording: live.current.phase === 'listening' };
            if (!press.recording) live.current.onTalk?.('start');
        };
        const up = (event: KeyboardEvent) => {
            if (!press) return;
            const { binding } = useShortcutStore.getState().shortcuts.find(item => item.id === 'pushToTalk')!;
            const modifier = MODIFIERS[event.key];
            // The default keys always work in the composer, so a D counts beside the user's own choice
            if (!(modifier ? binding[modifier] || modifier === 'ctrlKey' : [binding.key, 'd'].includes(event.key.toLowerCase()))) return;
            const { at, recording } = press;
            press = null;
            if (talkRelease(performance.now() - at, recording) === 'send') live.current.onTalk?.('send');
        };
        // The window lost the keyboard: the release never comes, so a held recording is dropped
        const blur = () => {
            if (press && !press.recording && performance.now() - press.at >= TALK_HOLD_MS) live.current.onTalk?.('cancel');
            press = null;
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('[aria-modal="true"], [role="menu"], [role="listbox"]')) return;
            const { phase, onTalk, onStopTurn } = live.current;
            if (phase === 'listening' && onTalk) onTalk('cancel');
            else if (['transcribing', 'thinking', 'voicing', 'speaking'].includes(phase!)) onStopTurn?.();
            else return;
            event.preventDefault();
        };
        document.addEventListener(DICTATION_SHORTCUT, down);
        document.addEventListener('keydown', escape);
        window.addEventListener('keyup', up, true);
        window.addEventListener('blur', blur);
        return () => {
            document.removeEventListener(DICTATION_SHORTCUT, down);
            document.removeEventListener('keydown', escape);
            window.removeEventListener('keyup', up, true);
            window.removeEventListener('blur', blur);
        };
    }, [running]);
}
