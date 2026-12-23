import { useEffect, useMemo, useReducer, useRef } from 'react';
import type { ChatCall } from '@cluaiz/ui/chat';
import { errorMessage } from '../../../api/client/errors';
import { voiceApi, type VoiceOpened } from '../../../api/engine/voice/voice.api';
import { useChatStore } from '../../../store/chat/useChatStore';
import { CallClient } from '../call/callClient';
import { openCallMicrophone, type CallMicrophone } from '../call/callMicrophone';
import { callSettings, openCall, openMark, openRefusal, type OpenRefusal } from '../call/openCall';
import { callRefusal, type CallRefusal, type CallSetup } from '../utils/callRefusal';
import { NO_CALL, nextCall } from '../utils/callState';
import { createDraftChat } from '../utils/draftChat';
import { openToolkitSection } from '../components/chatInputHelpers';

/**
 * The voice call of the open chat for the SDK composer's `call` prop. Start checks what a call needs and says plainly
 * what is missing; it shows a running call only on the Engine's answer. A new chat is created by its call. Another
 * chat, a private switch, leaving the screen or closing the page ends the call. The microphone is open as long as the
 * call, so the first word is not lost; what it hears leaves this hook only while the user talks.
 */
export function useVoiceCall({ chatId, setup }: { chatId: string | null; setup: CallSetup }): ChatCall {
    const [state, dispatch] = useReducer(nextCall, NO_CALL);
    const run = useRef(0), latest = useRef(setup), client = useRef<CallClient | null>(null), microphone = useRef<CallMicrophone | null>(null);
    /** The chat of this start or call: it may be created by it. */
    const chat = useRef<string | null>(chatId), creating = useRef(false);
    latest.current = setup;

    const closeMicrophone = () => { microphone.current?.close(); microphone.current = null; };
    const openMicrophone = async () => {
        const mine = run.current;
        const opened = await openCallMicrophone(samples => client.current?.hear(samples), () => client.current?.end());
        if (mine !== run.current) opened.close(); else microphone.current = opened;
    };

    const start = async (takeOver = false) => {
        if (client.current) return;
        const mine = ++run.current, gone = () => mine !== run.current;
        dispatch({ type: 'start' });
        const refuse = ({ retry, models, takeOver: move, ...note }: CallRefusal & OpenRefusal) => {
            if (gone()) return;
            closeMicrophone();
            dispatch({ type: 'blocked', note: { ...note, action:
            move ? { label: 'Move it here', onSelect: () => void start(true) }
                : retry ? { label: 'Try again', onSelect: () => void start() }
                    : models ? { label: 'Open models', onSelect: () => openToolkitSection('models') } : undefined } });
        };
        const refusal = await callRefusal(latest.current, { engineHasCalls: () => voiceApi.available(), openMicrophone });
        if (refusal) return refuse(refusal);
        if (gone()) return;
        const { chatModel, sttModel, ttsModel } = latest.current;
        const settings = callSettings({ chat: chatModel!, stt: sttModel!, tts: ttsModel! });
        let opened: VoiceOpened;
        try {
            if (!chat.current) {
                creating.current = true;
                try { chat.current = await createDraftChat(); } finally { creating.current = false; }
                // Another chat was opened meanwhile
                if (!gone() && useChatStore.getState().activeSessionId !== chat.current) drop();
            }
            if (gone()) return;
            const id = chat.current!;
            opened = await openCall({ id, projectId: useChatStore.getState().sessions[id]?.engineProjectId }, settings, takeOver);
        } catch (error) {
            return refuse(chat.current ? openRefusal(error, settings) : { title: 'The chat could not be created', hint: errorMessage(error), failed: true, retry: true });
        }
        const call = new CallClient(opened, { emit: event => {
            if (event.type === 'end') { openMark.clear(); if (client.current === call) { client.current = null; closeMicrophone(); } }
            if (!gone()) dispatch(event);
        } });
        // The user left while the Engine opened it: nobody would end it
        if (gone()) { call.end(); return; }
        client.current = call;
        openMark.set(chat.current!);
        dispatch({ type: 'connected', at: Date.now() });
        void call.follow();
    };
    const drop = () => { run.current++; client.current?.end(); client.current = null; closeMicrophone(); dispatch({ type: 'close' }); };
    const end = () => { if (client.current) client.current.end(); else drop(); };

    // The call belongs to one chat. The id that its own start gave to a new chat is the same chat.
    useEffect(() => {
        if (chat.current !== chatId && !creating.current) drop();
        chat.current = chatId;
    }, [chatId]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => drop, [setup.privateChat]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const leave = () => client.current?.end();
        window.addEventListener('pagehide', leave);
        return () => window.removeEventListener('pagehide', leave);
    }, []);

    return useMemo(() => ({ ...state, onStart: () => void start(), onEnd: end, onClose: drop, onTalk: action => client.current?.talk(action) }), [state]); // eslint-disable-line react-hooks/exhaustive-deps
}
