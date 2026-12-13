import React, { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { ChevronDown, Mic, MicOff } from '@cluaiz/ui/icon';
import { motion } from 'framer-motion';
import { ChatVoiceButton } from '@cluaiz/ui/chat';
import {
    AudioControlSettingsModal,
    getStoredMicSettings,
    MicSettings
} from './AudioControlSettingsModal';
import { useDictation } from '../../features/chat/hooks/useDictation';
import { speechTurns } from '../../services/audio/speechTurns';
import { useVoiceSessionStore } from '../../store/chat/useVoiceSessionStore';
import { DICTATION_SHORTCUT } from '../../store/ui/useShortcutStore';

export type VoiceMode = 'record_send' | 'live_interaction';

/** Voice mode: without any answer starting this long after a turn, listening resumes */
const NO_ANSWER_RESUME_MS = 30000;

export interface VoiceInputControlProps {
    disabled?: boolean;
    className?: string;
    /** The assistant is writing an answer in this chat */
    isAnswering?: boolean;
    /** Everything heard since the microphone started (shown in the input box) */
    onText?: (text: string) => void;
    dictationShortcut?: boolean;
    /** Voice mode: the user finished a turn; send it */
    onTurnEnd?: (text: string) => void;
    /** Voice mode: the user spoke over the answer; stop it */
    onInterrupt?: () => void;
    onError?: (message: string) => void;
    onVoiceStateChange?: (isActive: boolean, mode: VoiceMode) => void;
    onVoiceFrequencyChange?: (frequency: number) => void;
}

/**
 * Microphone button. Record: words are typed while you speak, stop when done. Voice mode: a pause
 * sends the turn, the answer is spoken (MessageBubble), then the microphone listens again.
 */
export interface VoiceInputHandle {
    /** Stops the microphone and drops what is not typed yet (the user typed instead) */
    cancel: () => void;
}

export const VoiceInputControl = forwardRef<VoiceInputHandle, VoiceInputControlProps>(({
    disabled = false,
    className = '',
    isAnswering = false,
    onText,
    dictationShortcut = false,
    onTurnEnd,
    onInterrupt,
    onError,
    onVoiceStateChange,
    onVoiceFrequencyChange,
}, ref) => {
    const [micSettings, setMicSettings] = useState<MicSettings>(getStoredMicSettings);
    const mode = micSettings.mode;
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [liveFrequency, setLiveFrequency] = useState(0);
    const controlRef = useRef<HTMLDivElement>(null);
    const setVoiceSession = useVoiceSessionStore((s) => s.setActive);

    // Voice mode turn: after a turn is sent, wait for the answer to be written and said
    const awaitingAnswerRef = useRef(false);
    const sawAnswerRef = useRef(false);
    const fallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const dictation = useDictation(mode === 'live_interaction' ? 'voice' : 'record', {
        onText: (text) => onText?.(text),
        onTurnEnd: (text) => {
            awaitingAnswerRef.current = true;
            sawAnswerRef.current = false;
            dictation.pauseListening();
            if (fallbackRef.current) clearTimeout(fallbackRef.current);
            fallbackRef.current = setTimeout(() => {
                if (awaitingAnswerRef.current && !sawAnswerRef.current) resume();
            }, NO_ANSWER_RESUME_MS);
            onTurnEnd?.(text);
        },
        onInterrupt: () => {
            awaitingAnswerRef.current = false;
            speechTurns.stopAll();
            onInterrupt?.();
        },
        onLevel: (level) => {
            setLiveFrequency(level);
            onVoiceFrequencyChange?.(level);
        },
        onError: (message) => {
            onError?.(message);
            stopMic();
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
        onVoiceStateChange?.(dictation.active, mode);
        setVoiceSession(dictation.active && mode === 'live_interaction');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dictation.active, mode]);

    useEffect(() => () => {
        if (fallbackRef.current) clearTimeout(fallbackRef.current);
        setVoiceSession(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const stopMic = () => {
        awaitingAnswerRef.current = false;
        if (fallbackRef.current) clearTimeout(fallbackRef.current);
        void dictation.stop();
        setLiveFrequency(0);
    };

    useEffect(() => {
        if (!dictationShortcut) return;
        const activateMic = (event: Event) => {
            const button = controlRef.current?.querySelector('button');
            if (event.defaultPrevented || !button || button.disabled || !button.getClientRects().length) return;
            event.preventDefault();
            if (!(event as CustomEvent<{ repeat: boolean }>).detail.repeat) button.click();
        };
        document.addEventListener(DICTATION_SHORTCUT, activateMic);
        return () => document.removeEventListener(DICTATION_SHORTCUT, activateMic);
    }, [dictationShortcut]);

    // The user typed in the box: the microphone stops at once and nothing heard is typed any more
    useImperativeHandle(ref, () => ({
        cancel: () => {
            awaitingAnswerRef.current = false;
            if (fallbackRef.current) clearTimeout(fallbackRef.current);
            dictation.cancel();
            setLiveFrequency(0);
        },
    }));

    const handleSettingsChange = (newSettings: MicSettings) => {
        // Switching mode ends the running session
        if (dictation.active && newSettings.mode !== mode) stopMic();
        setMicSettings(newSettings);
    };

    const isActive = dictation.active;

    return (
        <ChatVoiceButton
            ref={controlRef}
            className={className}
            active={isActive}
            audioLevel={liveFrequency}
            disabled={disabled}
            onStart={() => {
                if (!dictation.active) void dictation.start(mode === 'live_interaction' ? 'voice' : 'record');
            }}
            onStop={(reason) => {
                if (reason === 'cancel') dictation.cancel();
                else stopMic();
            }}
        />
    );
});
VoiceInputControl.displayName = 'VoiceInputControl';
export default VoiceInputControl;
