import { useCallback, useEffect, useState } from 'react';
import { chatRecordsApi, type SentFile } from '../../../api/engine/chat/chatHistory.api';
import { CepError } from '../../../api/client/cep';
import { errorMessage } from '../../../api/client/errors';

const PAGE = 500, FIRST_PAUSE = 400, LONGEST_PAUSE = 5000;
const UNKNOWN_METHOD = -32601;

export interface SentFiles {
    files: SentFile[];
    /** The first page is not here yet */
    loading: boolean;
    /** The Engine still reads older chats */
    building: boolean;
    error?: string;
}

const wait = (ms: number, signal: AbortSignal) => new Promise<void>(done => {
    const end = () => { clearTimeout(timer); signal.removeEventListener('abort', end); done(); };
    const timer = setTimeout(end, ms);
    signal.addEventListener('abort', end);
});

/** Reads the list of every sent file, again and again while the Engine still builds it. Reads no message. */
export async function readSentFiles(show: (files: SentFile[], building: boolean) => void, signal: AbortSignal): Promise<void> {
    let before: SentFile[] = [], pause = FIRST_PAUSE;
    while (!signal.aborted) {
        const files: SentFile[] = [];
        let building = false, after: string | undefined;
        do {
            const page = await chatRecordsApi.files({ limit: PAGE, after }, signal);
            if (signal.aborted) return;
            files.push(...page.files);
            building ||= page.building;
            after = page.next && page.next !== after ? page.next : undefined;
            // A second reading must not make the list shorter while it runs
            if (files.length >= before.length) show([...files], building || Boolean(after));
        } while (after);
        show(files, building);
        if (!building) return;
        pause = files.length > before.length ? FIRST_PAUSE : Math.min(LONGEST_PAUSE, pause * 2);
        before = files;
        await wait(pause, signal);
    }
}

/** `epoch` changes with the Engine and the user: the list belongs to them. */
export function useSentFiles(on: boolean, epoch: number): SentFiles & { again: () => void; forget: (gone: (file: SentFile) => boolean) => void } {
    const [state, setState] = useState<SentFiles>({ files: [], loading: on, building: false });
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        if (!on) return;
        const stop = new AbortController();
        setState({ files: [], loading: true, building: false });
        readSentFiles((files, building) => setState({ files, building, loading: false }), stop.signal).catch(error => {
            if (stop.signal.aborted) return;
            // An Engine without this list: only what the AI made is shown
            const missing = error instanceof CepError && error.code === UNKNOWN_METHOD;
            setState(now => ({ ...now, loading: false, building: false, error: missing ? undefined : errorMessage(error) }));
        });
        return () => stop.abort();
    }, [on, epoch, attempt]);
    const again = useCallback(() => setAttempt(now => now + 1), []);
    const forget = useCallback((gone: (file: SentFile) => boolean) => setState(now => ({ ...now, files: now.files.filter(file => !gone(file)) })), []);
    return { ...state, again, forget };
}
