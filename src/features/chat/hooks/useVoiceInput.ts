import { useEffect, useRef, useState } from 'react';
import type { VoicePillStopReason } from '@cluaiz/ui/chat';
import { getStoredMicSettings, type MicSettings } from '../../../components/ui/AudioControlSettingsModal';
import { useDictation } from './useDictation';
import { speechTurns } from '../../../services/audio/speechTurns';
import { useVoiceSessionStore } from '../../../store/chat/useVoiceSessionStore';
import { DICTATION_SHORTCUT } from '../../../store/ui/useShortcutStore';

/** Voice mode: without any answer starting this long after a turn, listening resumes */
const NO_ANSWER_RESUME_MS = 30000;

interface VoiceInputOptions {
    /** The assistant is writing an answer in this chat */
    isAnswering: boolean;
    /** The dictation shortcut starts and stops the microphone */
    shortcut: boolean;
    /** Speech only becomes text in the box, also when voice mode is chosen: a pause sends nothing */
    onlyText?: boolean;
    /** Asked at the start: why the microphone cannot be used now, which goes to `onError` */
    refusal?(): string | null;
    /** Voice mode: the user finished a turn; send it */
    onTurnEnd(text: string): void;
    /** Voice mode: the user spoke over the answer; stop it */
    onInterrupt(): void;
    onError(message: string): void;
}

/**
 * The App's microphone for the SDK composer (voiceActive, voiceLevel, voiceText, onVoiceStart/Stop/Cancel).
 * Record: words are typed while you speak, stop when done. Voice mode: a pause sends the turn, the answer is
 * spoken, then the microphone listens again.
 */
export function useVoiceInput({ isAnswering, shortcut, onlyText, refusal, onTurnEnd, onInterrupt, onError }: VoiceInputOptions) {
    const [micSettings] = useState<MicSettings>(getStoredMicSettings);
    const mode = onlyText ? 'record' : micSettings.mode;
    const [level, setLevel] = useState(0);
    /** From the press until the microphone is open or refused. The button opens with the press, and closes only when `voiceActive` ends. */
    const [starting, setStarting] = useState(false);
    const settle = () => { setTimeout(() => setStarting(false)); };
    const [heard, setHeard] = useState<string | undefined>(undefined);
    const setVoiceSession = useVoiceSessionStore(s => s.setActive);

    // Voice mode turn: after a turn is sent, wait for the answer to be written and said
    const awaitingAnswerRef = useRef(false);
    const sawAnswerRef = useRef(false);
    const fallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const callbacks = useRef({ onTurnEnd, onInterrupt, onError });
    callbacks.current = { onTurnEnd, onInterrupt, onError };

    const dictation = useDictation(mode === 'live_interaction' ? 'voice' : 'record', {
        onText: text => setHeard(text),
        onTurnEnd: text => {
            awaitingAnswerRef.current = true;
            sawAnswerRef.current = false;
            dictation.pauseListening();
            if (fallbackRef.current) clearTimeout(fallbackRef.current);
            fallbackRef.current = setTimeout(() => {
                if (awaitingAnswerRef.current && !sawAnswerRef.current) resume();
            }, NO_ANSWER_RESUME_MS);
            setHeard(undefined);
            callbacks.current.onTurnEnd(text);
        },
        onInterrupt: () => {
            awaitingAnswerRef.current = false;
            speechTurns.stopAll();
            callbacks.current.onInterrupt();
        },
        onLevel: setLevel,
        onError: message => {
            callbacks.current.onError(message);
            stop();
        },
    });

    const resume = () => {
        awaitingAnswerRef.current = false;
        if (fallbackRef.current) clearTimeout(fallbackRef.current);
        dictation.resumeListening();
    };

    // The answer has been written and said: listen for the next turn
    useEffect(() => {
        if (isAnswering) sawAnswerRef.current = true;
        const check = () => {
            if (awaitingAnswerRef.current && sawAnswerRef.current && !isAnswering && speechTurns.isIdle()) resume();
        };
        check();
        return speechTurns.subscribe(check);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAnswering]);

    useEffect(() => {
        setVoiceSession(dictation.active && mode === 'live_interaction');
        if (dictation.active) setStarting(false); else { setHeard(undefined); setLevel(0); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dictation.active, mode]);

    useEffect(() => () => {
        if (fallbackRef.current) clearTimeout(fallbackRef.current);
        setVoiceSession(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const stop = () => {
        awaitingAnswerRef.current = false;
        if (fallbackRef.current) clearTimeout(fallbackRef.current);
        void dictation.stop();
        setLevel(0);
        settle();
    };
    const start = () => {
        if (dictation.active) return;
        setStarting(true);
        const why = refusal?.();
        if (why) { settle(); callbacks.current.onError(why); return; }
        void dictation.start(mode === 'live_interaction' ? 'voice' : 'record');
    };
    /** The user typed in the box: the microphone stops at once and nothing heard is typed any more */
    const cancel = () => {
        awaitingAnswerRef.current = false;
        if (fallbackRef.current) clearTimeout(fallbackRef.current);
        dictation.cancel();
        setLevel(0);
        settle();
    };

    // The dictation shortcut starts or stops the microphone
    const live = useRef({ active: dictation.active, start, stop });
    live.current = { active: dictation.active, start, stop: dictation.processing ? cancel : stop };
    useEffect(() => {
        if (!shortcut) return;
        const toggle = (event: Event) => {
            if (event.defaultPrevented) return;
            event.preventDefault();
            if ((event as CustomEvent<{ repeat: boolean }>).detail?.repeat) return;
            if (live.current.active) live.current.stop(); else live.current.start();
        };
        document.addEventListener(DICTATION_SHORTCUT, toggle);
        return () => document.removeEventListener(DICTATION_SHORTCUT, toggle);
    }, [shortcut]);

    return {
        voiceActive: dictation.active || starting,
        voiceProcessing: dictation.processing,
        voiceLevel: level,
        voiceText: heard,
        onVoiceStart: start,
        onVoiceStop: (reason: VoicePillStopReason) => { if (reason === 'cancel') cancel(); else stop(); },
        onVoiceCancel: cancel,
    };
}
