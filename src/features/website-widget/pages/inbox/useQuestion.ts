import { useEffect, useRef, useState } from 'react';
import type { Target } from '../../data/page.ts';
import type { WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { countOf, upTo } from './deleteChats.ts';

/** A question about many chats before something is done with them. `count` is null while it is being read. */
export interface ChatsQuestion { target: Target; /** One chat has a name */ name?: string; /** The chats are the selection, which ends when it is done */ selected: boolean; count: number | null; problem?: string }

/** Asks with the number of this moment. `nothing`: what cannot be done when the chats cannot be counted, such as "deleted". */
export function useQuestion(source: WidgetSource, nothing: string) {
    const [question, setQuestion] = useState<ChatsQuestion | null>(null), counting = useRef<AbortController | null>(null);
    useEffect(() => () => counting.current?.abort(), []);
    const close = () => { counting.current?.abort(); setQuestion(null); };
    const ask = (target: Target, selected: boolean, name?: string) => {
        counting.current?.abort();
        if ('ids' in target) { setQuestion({ target, name, selected, count: target.ids.length }); return; }
        // The sample writes its messages at a time of its own
        const { signal } = counting.current = new AbortController(), fixed = upTo(target, source.sample ? Number.MAX_SAFE_INTEGER : Date.now()), about = { target: fixed, selected };
        setQuestion({ ...about, count: null });
        countOf(source, fixed, signal).then(
            count => { if (!signal.aborted) setQuestion({ ...about, count, ...(count === null && { problem: 'This server does not say how many chats match. Select them one by one.' }) }); },
            error => { if (!signal.aborted) setQuestion({ ...about, count: null, problem: `The chats could not be counted, so nothing can be ${nothing} now. ${problemText(error)}` }); });
    };
    return { question, ask, close };
}
