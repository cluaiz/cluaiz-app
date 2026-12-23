import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { ChatCall } from '@cluaiz/ui/chat';
import { voiceApi } from '../../../api/engine/voice/voice.api';
import { callRefusal, type CallSetup } from '../utils/callRefusal';
import { NO_CALL, nextCall } from '../utils/callState';
import { openToolkitSection } from '../components/chatInputHelpers';

async function openMicrophone() {
    const devices = navigator.mediaDevices;
    if (!devices?.getUserMedia) throw Object.assign(new Error('No microphone access'), { name: 'NotAllowedError' });
    const stream = await devices.getUserMedia({ audio: true });
    stream.getTracks().forEach(track => track.stop());
}

/**
 * The voice call of the open chat for the SDK composer's `call` prop. Start checks what a call needs and says plainly
 * what is missing; it shows a running call only on the Engine's answer. Another chat, a private switch or leaving the
 * screen drops the strip, and an answer that arrives after that is ignored.
 */
export function useVoiceCall({ chatId, setup }: { chatId: string | null; setup: CallSetup }): ChatCall {
    const [state, dispatch] = useReducer(nextCall, NO_CALL);
    const run = useRef(0), latest = useRef(setup);
    latest.current = setup;

    const start = async () => {
        const mine = ++run.current;
        dispatch({ type: 'start' });
        const { retry, models, ...note } = await callRefusal(latest.current, { engineHasCalls: () => voiceApi.available(), openMicrophone });
        if (mine !== run.current) return;
        const action = retry ? { label: 'Try again', onSelect: () => void start() }
            : models ? { label: 'Open models', onSelect: () => openToolkitSection('models') } : undefined;
        dispatch({ type: 'blocked', note: { ...note, action } });
    };
    const drop = () => { run.current++; dispatch({ type: 'close' }); };

    // The call belongs to one chat: opening another one, or switching it to private, leaves it
    useEffect(() => drop, [chatId, setup.privateChat]);

    return useMemo(() => ({ ...state, onStart: () => void start(), onEnd: drop, onClose: drop }), [state]); // eslint-disable-line react-hooks/exhaustive-deps
}
