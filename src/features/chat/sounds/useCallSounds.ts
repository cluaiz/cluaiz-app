import { useEffect, useRef } from 'react';
import type { ChatCall, ChatJob } from '@cluaiz/ui/chat';
import { soundManager } from '../../../services/sound/soundManager';
import { CallSounds } from './callSounds';

const NO_JOBS: ChatJob[] = [];

/** The sounds of the open chat's call and agents. */
export function useCallSounds(chatId: string | null, call: Pick<ChatCall, 'phase' | 'note' | 'muted'> | undefined, jobs: ChatJob[] = NO_JOBS): void {
    const sounds = useRef<CallSounds | null>(null), phase = call?.phase ?? null, note = call?.note, muted = call?.muted;
    useEffect(() => {
        sounds.current ??= new CallSounds(moment => soundManager.playCall(moment));
        sounds.current.see({ chatId, phase, note, muted, jobs });
    }, [chatId, phase, note, muted, jobs]);
    useEffect(() => () => { sounds.current?.stop(); sounds.current = null; }, []);
}
