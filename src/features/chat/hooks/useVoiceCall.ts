import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ChatCall, ChatCallNote } from '@cluaiz/ui/chat';
import { errorMessage } from '../../../api/client/errors';
import { voiceApi, type VoiceOpened } from '../../../api/engine/voice/voice.api';
import { workApi } from '../../../api/engine/work/work.api';
import { useChatStore } from '../../../store/chat/useChatStore';
import { CallClient } from '../call/callClient';
import { noJobsNote } from '../call/callNotes';
import { CallPlayer } from '../call/callPlayer';
import { SpokenTurns } from '../call/spokenTurns';
import { SpokenWord } from '../call/spokenWord';
import { useSpeechHighlightPainter } from '../../../components/ui/speechHighlight';
import { openCallMicrophone, type CallMicrophone } from '../call/callMicrophone';
import { callSettings, openCall, openMark, openRefusal, type OpenRefusal } from '../call/openCall';
import { callRefusal, microphoneRefusal, type CallRefusal, type CallSetup } from '../utils/callRefusal';
import { NO_CALL, nextCall } from '../utils/callState';
import { createDraftChat } from '../utils/draftChat';
import { maybeGenerateChatTitle } from '../utils/chatTitleGenerator';
import { openToolkitSection } from '../components/chatInputHelpers';

/** How long "Call ended" and the length of the call are shown. */
const ENDED_MS = 4000;
/** What this call cannot do is said for this long without a break. Who talks before that finds it again after the turn. */
const LIMIT_MS = 8000;

/**
 * The voice call of the open chat for the SDK composer's `call` prop. Start checks what a call needs and says plainly
 * what is missing; it shows a running call only on the Engine's answer. A new chat is created by its call. Another
 * chat, a private switch, leaving the screen or closing the page ends the call. The microphone is open as long as the
 * call is, so the first word is not lost, and closed while it is off; what it hears leaves this hook only while the user talks.
 */
export function useVoiceCall({ chatId, setup, deaf = false, handsFree = true, onJob, approvalMode, tell, onUnsent, mayStart = () => true }: { /** What the user said and did not send, because the microphone or the call was closed in the middle. Only for the open chat. */ onUnsent?(words: string): void; /** Asked by each start, also by "Try again" of a note. */ mayStart?(): boolean; chatId: string | null; setup: CallSetup; /** An agent of this chat began, went on or ended. */ onJob?(): void; /** For the agents that the voice sends out. */ approvalMode?: string; /** Tells the user something in one line. */ tell?(text: string): void; /** A typed message is being answered: what is said now is not for the call. */ deaf?: boolean; /** Off: `onTalk` says when the user talks. */ handsFree?: boolean }): ChatCall & { writing(): boolean; settled(): Promise<void> } {
    const [state, dispatch] = useReducer(nextCall, NO_CALL);
    const [limit, setLimit] = useState<ChatCallNote | null>(null);
    const run = useRef(0), latest = useRef(setup), ignoring = useRef(deaf), asked = useRef(mayStart), work = useRef({ onJob, approvalMode, tell, onUnsent }), client = useRef<CallClient | null>(null), microphone = useRef<CallMicrophone | null>(null);
    const texts = useRef<SpokenTurns | null>(null);
    /** The chat of this start or call: it may be created by it. */
    const chat = useRef<string | null>(chatId), creating = useRef(false), resuming = useRef(false);
    /** Until the Engine has ended the last call, or the one of a start that the user left: it has room for one in a chat. */
    const ending = useRef<Promise<unknown>>(Promise.resolve());
    /** The approval mode of the open call; null: its Engine gives no work to agents. */
    const mode = useRef<string | null | undefined>(null);
    useSpeechHighlightPainter();
    latest.current = setup;
    asked.current = mayStart;
    ignoring.current = deaf;
    work.current = { onJob, approvalMode, tell, onUnsent };

    /** Words that are still on the way hold up their own chat only. */
    const spokenHere = () => texts.current?.chatId === chat.current ? texts.current : null;

    const closeMicrophone = () => { microphone.current?.close(); microphone.current = null; };
    /** `wanted`: asked once it is open, which can take as long as the user needs to allow it. */
    const openMicrophone = async (wanted: () => boolean) => {
        const opened = await openCallMicrophone(samples => client.current?.hear(samples), () => { closeMicrophone(); microphoneLost(); });
        if (!wanted()) opened.close(); else microphone.current = opened;
    };
    const microphoneLost = () => client.current?.pause({ title: 'The microphone was disconnected', hint: 'Connect one, then resume the call', failed: true });
    /** The microphone goes off and the system's sign with it. The answer that is made or spoken goes on. */
    const mute = () => { closeMicrophone(); client.current?.mute(); };
    const resume = async () => {
        const call = client.current;
        if (!call || resuming.current) return;
        resuming.current = true;
        try {
            if (!microphone.current) await openMicrophone(() => client.current === call);
            await call.resume();
        } catch (error) {
            const { title, hint, failed } = microphoneRefusal(error);
            if (client.current === call) dispatch({ type: call.isMuted ? 'mute' : 'pause', note: { title, hint, failed } });
        } finally { resuming.current = false; }
    };

    const start = async (takeOver = false) => {
        if (client.current || !asked.current()) return;
        const player = new CallPlayer();
        player.open();
        const mine = ++run.current, gone = () => mine !== run.current;
        dispatch({ type: 'start' });
        const refuse = ({ retry, models, takeOver: move, ...note }: CallRefusal & OpenRefusal) => {
            player.close();
            if (gone()) return;
            closeMicrophone();
            dispatch({ type: 'blocked', note: { ...note,
                action: move ? { label: 'Move it here', onSelect: () => void start(true) }
                    : retry ? { label: 'Try again', onSelect: () => void start() }
                        : models ? { label: 'Open models', onSelect: () => openToolkitSection('models') } : undefined } });
        };
        const refusal = await callRefusal(latest.current, { engineHasCalls: () => voiceApi.available(), openMicrophone: () => openMicrophone(() => !gone()) });
        if (refusal) return refuse(refusal);
        if (gone()) { player.close(); return; }
        const { chatModel, sttModel, ttsModel } = latest.current;
        const settings = callSettings({ chat: chatModel!, stt: sttModel!, tts: ttsModel! }), instruction = latest.current.instruction?.();
        if (instruction) settings.spoken_instruction = instruction;
        // An Engine whose calls give no work to agents refuses the field
        let agents = true;
        if (work.current.approvalMode) {
            // Without an answer nobody knows whether the agents of this call would keep to the chosen mode
            try { agents = await workApi.available(); }
            catch (error) { return refuse({ title: 'The approval mode could not be set', hint: errorMessage(error), failed: true, retry: true }); }
        }
        if (gone()) { player.close(); return; }
        let opened: VoiceOpened, over = () => {};
        const before = ending.current;
        ending.current = Promise.all([before, new Promise<void>(done => { over = done; })]);
        try {
            await before;
            if (!chat.current) {
                creating.current = true;
                try { chat.current = await createDraftChat(); } finally { creating.current = false; }
                // Another chat was opened meanwhile
                if (!gone() && useChatStore.getState().activeSessionId !== chat.current) drop();
            }
            if (gone()) { player.close(); return; }
            const id = chat.current!, chosen = work.current.approvalMode;
            // It may have been changed since it was looked at
            if (agents && chosen) settings.approval_mode = chosen; else delete settings.approval_mode;
            opened = await openCall({ id, projectId: useChatStore.getState().sessions[id]?.engineProjectId }, settings, takeOver);
            // The user left while the Engine opened it: nobody else would end it
            if (gone()) { openMark.clear(); player.close(); await voiceApi.end(opened).catch(() => { /* the lease runs out in the Engine */ }); return; }
        } catch (error) {
            return refuse(chat.current ? openRefusal(error, settings) : { title: 'The chat could not be created', hint: errorMessage(error), failed: true, retry: true });
        } finally { over(); }
        const id = chat.current!, word = new SpokenWord(() => player.position()), spoken = texts.current = new SpokenTurns(id, row => word.show(row));
        const call = new CallClient(opened, { deaf: () => ignoring.current, job: () => work.current.onJob?.(), report: (task, status) => spoken.report(task, status), told: () => spoken.told(), says: () => spoken.says(), said: text => spoken.heard(text), wrote: (sentence, text, said) => { spoken.wrote(sentence, text); word.text(sentence, text, said); },
            writing: (after, text) => spoken.writes(after, text), timed: (sentence, times) => word.times(sentence, times), hearing: text => spoken.hearing(text),
            // The call of a chat that is left ends when another one is open: its words are not for the message box there
            unsent: () => { const words = spoken.takeUnsent(); if (words && useChatStore.getState().activeSessionId === id) work.current.onUnsent?.(words); },
            answered: text => { spoken.answered(text); word.text(0, text); }, over: how => spoken.over(how), emit: event => {
            word.follow(event);
            // Words that became no turn
            if (['talk', 'cancel', 'listen', 'stopped', 'pause', 'end'].includes(event.type)) spoken.hearing('');
            if (event.type === 'end') {
                openMark.clear();
                spoken.end();
                // The model is free now, and results that nobody told come into the chat without a call
                void spoken.settled().then(() => { work.current.onJob?.(); return maybeGenerateChatTitle({ sessionId: id, model: chatModel! }); });
                if (client.current === call) { client.current = null; closeMicrophone(); }
            }
            if (!gone()) dispatch(event);
        } }, player, handsFree);
        client.current = call;
        mode.current = agents ? settings.approval_mode : null;
        openMark.clear();
        setLimit(noJobsNote(opened.no_jobs) ?? null);
        dispatch({ type: 'connected', at: Date.now() });
        void call.follow();
        modeKept();
        if (!microphone.current) microphoneLost();
    };
    /** The Engine takes the mode with the start of a call and not later. */
    const modeKept = () => { if (client.current && mode.current !== null && work.current.approvalMode !== mode.current) work.current.tell?.('Agents of this call keep the approval mode it began with. End it and call again to use the new one.'); };
    const hangUp = () => { const call = client.current; if (call) ending.current = Promise.all([ending.current, call.end()]); };
    const drop = () => { run.current++; hangUp(); client.current = null; closeMicrophone(); dispatch({ type: 'close' }); };
    const end = () => { if (client.current) hangUp(); else drop(); };

    // The call belongs to one chat. The id that its own start gave to a new chat is the same chat.
    useEffect(() => {
        if (chat.current !== chatId && !creating.current) drop();
        chat.current = chatId;
    }, [chatId]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => drop, [setup.privateChat]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(modeKept, [approvalMode]); // eslint-disable-line react-hooks/exhaustive-deps
    // An end with a reason stays until it is read
    useEffect(() => {
        if (state.phase !== 'ended' || state.note) return;
        const timer = setTimeout(drop, ENDED_MS);
        return () => clearTimeout(timer);
    }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
    const limited = state.phase === 'ready' && !state.note && limit;
    useEffect(() => {
        if (!limited) return;
        const timer = setTimeout(() => setLimit(null), LIMIT_MS);
        return () => clearTimeout(timer);
    }, [limited]);
    useEffect(() => {
        // When the last request does not reach the Engine, the reloaded page ends the call by this mark
        const leave = () => { const call = client.current; if (call) { void call.end(); openMark.set(chat.current!, call.lease); } };
        window.addEventListener('pagehide', leave);
        return () => window.removeEventListener('pagehide', leave);
    }, []);

    return useMemo(() => ({ ...state, note: limited || state.note, level: () => (state.phase === 'listening' || (handsFree && state.phase === 'ready') ? microphone.current?.level() : client.current?.level()) ?? 0, onStart: () => void start(), onEnd: end, onClose: drop, onPause: mute, onResume: () => void resume(), handsFree, onTalk: handsFree ? undefined : action => client.current?.talk(action), onStopTurn: () => client.current?.stopTurn(),
        writing: () => Boolean(spokenHere()?.writing), settled: async () => spokenHere()?.settled() }), [state, limited, handsFree]); // eslint-disable-line react-hooks/exhaustive-deps
}
