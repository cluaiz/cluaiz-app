import { useEffect, useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import type { ChatRow } from '../../data/chatRecords.ts';
import type { Target } from '../../data/page.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { countOf, deletedWords, notThere, upTo } from './deleteChats.ts';
import { nameOf } from './inboxText.ts';

/** The question before chats are deleted. `count` is null while it is being read. */
export interface DeleteQuestion { target: Target; /** One chat has a name */ name?: string; count: number | null; problem?: string }

export interface DeleteChatsOptions {
    source: WidgetSource;
    /** Owner or admin of the organisation; the server allows nobody else */
    admin: boolean;
    /** The server deleted these: they leave the list, and what this browser kept for them goes too */
    onGone(ids: string[]): void;
    /** The list has to be read from the start: chats were deleted by a filter, so their ids are not known here */
    onReadAgain(): void;
    /** Chats that something is kept for here, such as the open one and those with a draft */
    known(): Iterable<string>;
    /** The deleting has ended. `selected`: it was the selection, and the server did it, so the selection is over */
    onEnd(selected: boolean): void;
}

/** Deleting chats for good: whether it is possible, the question, the work, and what is said about it */
export function useDeleteChats({ source, admin, onGone, onReadAgain, known, onEnd }: DeleteChatsOptions) {
    /** `null`: the server has not said yet whether it can */
    const [can, setCan] = useState<boolean | null>(null), [question, setQuestion] = useState<DeleteQuestion | null>(null), [busy, setBusy] = useState<string | null>(null);
    const running = useRef<Target | null>(null), counting = useRef<AbortController | null>(null);
    useEffect(() => {
        if (!admin) return;
        const stop = new AbortController();
        // Without an answer the control stays on: deleting itself then tells the truth
        source.canDeleteChats(stop.signal).then(setCan, () => { if (!stop.signal.aborted) setCan(true); });
        return () => stop.abort();
    }, [source, admin]);
    useEffect(() => () => counting.current?.abort(), []);
    /** Why Delete is off; empty when it is on */
    const off = !admin ? 'Only for admins' : can === null ? 'Not ready yet' : can ? '' : 'Server too old';

    const close = () => { counting.current?.abort(); setQuestion(null); };
    const ask = (target: Target, name?: string) => {
        if (off || running.current) return;
        counting.current?.abort();
        if ('ids' in target) { setQuestion({ target, name, count: target.ids.length }); return; }
        // The sample writes its messages at a time of its own
        const { signal } = counting.current = new AbortController(), fixed = upTo(target, source.sample ? Number.MAX_SAFE_INTEGER : Date.now());
        setQuestion({ target: fixed, count: null });
        countOf(source, fixed, signal).then(
            count => { if (!signal.aborted) setQuestion({ target: fixed, count, ...(count === null && { problem: 'This server does not say how many chats match. Select them one by one.' }) }); },
            error => { if (!signal.aborted) setQuestion({ target: fixed, count: null, problem: `The chats could not be counted, so nothing can be deleted now. ${problemText(error)}` }); });
    };

    const run = async (target: Target, count: number, name?: string) => {
        if (off) return;
        if (running.current) { toast.info('Other chats are being deleted. Wait until that is done.'); return; }
        running.current = target;
        const words = count === 1 ? 'Deleting 1 chat…' : `Deleting ${count.toLocaleString()} chats…${count >= 1000 ? ' This can take some minutes.' : ''}`;
        // One chat is gone in a moment; words that flash would only make the list jump
        const slow = setTimeout(() => setBusy(words), count === 1 ? 600 : 0);
        let done = false;
        try {
            const answer = await source.deleteChats(target);
            // One that somebody else deleted before is also "not deleted" for the server, and it is not a problem
            const before = new Set(answer.failed.length ? await notThere(source, answer.failed.slice(0, 50).map(one => one.id)) : []), kept = answer.failed.filter(one => !before.has(one.id));
            const said = deletedWords({ deleted: answer.deleted, failed: kept }, name);
            done = true;
            if ('ids' in target) {
                // Fewer than there should be: the list is asked instead of guessing which ones
                if (answer.deleted >= target.ids.length - answer.failed.length) onGone(target.ids.filter(id => !kept.some(one => one.id === id)));
                else onReadAgain();
            } else { onGone(await notThere(source, known())); onReadAgain(); }
            if (said.done) toast.success(said.done);
            if (kept.length || !before.size) { if (said.problem) toast.error(said.problem); } else if (!answer.deleted) toast.info(name ? `The chat with ${name} was already deleted.` : 'These chats were already deleted.');
        } catch (error) {
            if (error instanceof NotSupported) { setCan(false); toast.error('The connected server cannot delete chats yet. Nothing was deleted.'); }
            else {
                toast.error(count === 1 ? `The chat was not deleted. ${problemText(error)}` : `Deleting stopped. ${problemText(error)} The server may have deleted some of the chats; the list shows what is there now.`);
                // The answer was lost, not always the work
                onGone(await notThere(source, 'ids' in target && target.ids.length <= 50 ? target.ids : known()));
                if (count > 1) onReadAgain();
            }
        } finally {
            clearTimeout(slow);
            running.current = null;
            setBusy(null);
            onEnd(done && !name);
        }
    };
    return {
        off, question, busy, ask, close,
        /** The button of the question was held to its end */
        confirm: () => { if (question?.count) { close(); void run(question.target, question.count, question.name); } },
        /** Held on the row itself, so it was meant */
        one: (row: ChatRow) => void run({ ids: [row.session_id] }, 1, nameOf(row).text),
        /** A chat that is being deleted from here: its event must not be told as news of somebody else */
        isMine: (id: string) => running.current !== null && (!('ids' in running.current) || running.current.ids.includes(id)),
    };
}
