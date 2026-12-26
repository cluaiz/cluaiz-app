import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../../data/chatRecords.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { NOTE_PAGE, NOTE_PAGES, joinNotes } from './notes.ts';

export interface NotesState { phase: 'loading' | 'ready' | 'error' | 'unsupported'; notes: readonly ChatMessage[]; /** Older messages were not looked through yet */ more: boolean; reading: boolean }

/** The notes of one chat, newest first. The server keeps them between the messages, so the messages are read back in time. Give the caller the chat's id as `key`. */
export function useNotes(source: WidgetSource, id: string, news: number) {
    const [state, setState] = useState<NotesState>({ phase: 'loading', notes: [], more: false, reading: false });
    const older = useRef<string | null>(null), stop = useRef(new AbortController());

    const read = useCallback(async (from: string | null) => {
        const { signal } = stop.current;
        let before = from;
        setState(old => ({ ...old, reading: true }));
        try {
            for (let page = 0; page < NOTE_PAGES; page++) {
                const answer = await source.messages(id, { ...(before && { before }), limit: NOTE_PAGE }, signal);
                if (signal.aborted) return;
                before = older.current = answer.older_cursor;
                setState(old => ({ phase: 'ready', notes: joinNotes(old.notes, answer.messages), more: before !== null, reading: before !== null && page + 1 < NOTE_PAGES }));
                if (!before) return;
            }
        } catch (error) {
            if (!signal.aborted) setState(old => ({ ...old, phase: old.phase === 'ready' ? 'ready' : error instanceof NotSupported ? 'unsupported' : 'error', reading: false }));
        }
    }, [source, id]);

    useEffect(() => {
        stop.current = new AbortController();
        void read(null);
        return () => stop.current.abort();
    }, [read]);
    // A note of somebody else: it is on the newest page
    const seen = useRef(news);
    useEffect(() => {
        if (seen.current === news) return;
        seen.current = news;
        source.messages(id, { limit: NOTE_PAGE }, stop.current.signal).then(answer => setState(old => ({ ...old, notes: joinNotes(old.notes, answer.messages) })), () => { /* the next news reads again */ });
    }, [source, id, news]);

    return {
        ...state,
        again: () => void read(null),
        readOlder: () => void read(older.current),
        add: async (text: string) => { const note = await source.note(id, text); setState(old => ({ ...old, notes: joinNotes(old.notes, [note]) })); },
    };
}
