import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import type { ChatRow } from '../../data/chatRecords.ts';
import type { Target } from '../../data/page.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { answerLost, deletedWords, deletingWords, followDeleting, goneBefore, notThere } from './deleteChats.ts';
import { nameOf } from './inboxText.ts';
import { useQuestion } from './useQuestion.ts';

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

/** The deleting that was started here. It outlives the page: somebody who leaves the Inbox and comes back still sees it. */
let work: { target: Target; /** Null: too short to be shown */ words: string | null } | null = null;
const listeners = new Set<() => void>();
const setWork = (next: typeof work) => { work = next; listeners.forEach(tell => tell()); };
const workShown = (tell: () => void) => { listeners.add(tell); return () => { listeners.delete(tell); }; };

/** Deleting chats for good: whether it is possible, the question, the work, and what is said about it */
export function useDeleteChats({ source, admin, onGone, onReadAgain, known, onEnd }: DeleteChatsOptions) {
    /** `null`: the server has not said yet whether it can */
    const [can, setCan] = useState<boolean | null>(null), busy = useSyncExternalStore(workShown, () => work?.words ?? null);
    const left = useRef(false), asking = useQuestion(source, 'deleted');
    useEffect(() => { left.current = false; return () => { left.current = true; }; }, []);
    useEffect(() => {
        if (!admin) return;
        const stop = new AbortController();
        // Without an answer the control stays on: deleting itself then tells the truth
        source.canDeleteChats(stop.signal).then(setCan, () => { if (!stop.signal.aborted) setCan(true); });
        return () => stop.abort();
    }, [source, admin]);
    /** Why Delete is off; empty when it is on */
    const off = !admin ? 'Only for admins' : can === null ? 'Not ready yet' : can ? '' : 'Server too old';

    const ask = (target: Target, selected: boolean, name?: string) => { if (!off && !work) asking.ask(target, selected, name); };

    const run = async (target: Target, count: number, selected: boolean, name?: string) => {
        if (off) return;
        if (work) { toast.info('Other chats are being deleted. Wait until that is done.'); return; }
        setWork({ target, words: null });
        const say = (words: string) => setWork({ target, words });
        // One chat is gone in a moment; words that flash would only make the list jump
        const slow = setTimeout(() => say(deletingWords(count)), count === 1 ? 600 : 0);
        let done = false;
        /** No answer came, but the server may be at work: what is left tells how it goes. It is never called a failure before that is known. */
        const follow = async () => {
            clearTimeout(slow);
            say('No answer came yet. Looking at what the server has deleted…');
            const still = await followDeleting(source, target, (now, falling) => { if (falling && now) say(`The server is still deleting: ${now.toLocaleString()} ${now === 1 ? 'chat is' : 'chats are'} left. You can leave this page.`); },
                { patienceMs: count < 500 ? 10_000 : 60_000, stopped: () => left.current });
            if (left.current) { toast.info('The server may still be deleting chats. The Inbox shows what is left.'); return; }
            done = still === 0;
            if (done) toast.success(count === 1 ? deletedWords({ deleted: 1, failed: [] }, name).done! : 'The chats are deleted.');
            else if (still === null) toast.info(`The server does not answer, so it is not known whether the ${count === 1 ? 'chat is' : 'chats are'} deleted. Look at the list again when the server runs.`);
            else toast.info(count === 1 ? 'The server did not answer, and the chat is still there. Try again.' : `${still.toLocaleString()} of ${count.toLocaleString()} chats are still there. No answer came, so the reason is not known. Look at the list, then try again.`);
        };
        try {
            const answer = await source.deleteChats(target);
            // One that somebody else deleted before is also "not deleted" for the server, and it is not a problem
            const before = new Set(answer.failed.filter(one => goneBefore(one.reason)).map(one => one.id));
            for (const id of await notThere(source, answer.failed.filter(one => !before.has(one.id)).slice(0, 50).map(one => one.id))) before.add(id);
            const kept = answer.failed.filter(one => !before.has(one.id));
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
                if (answerLost(error)) await follow();
                else toast.error(count === 1 ? `The chat was not deleted. ${problemText(error)}` : `Deleting stopped. ${problemText(error)} The server may have deleted some of the chats; the list shows what is there now.`);
                // The answer was lost, not always the work
                onGone(await notThere(source, 'ids' in target && target.ids.length <= 50 ? target.ids : known()));
                if (count > 1) onReadAgain();
            }
        } finally {
            clearTimeout(slow);
            setWork(null);
            onEnd(done && selected);
        }
    };
    return {
        off, question: asking.question, busy, ask, close: asking.close,
        /** The button of the question was held to its end */
        confirm: () => { const { question, close } = asking; if (question?.count) { close(); void run(question.target, question.count, question.selected, question.name); } },
        /** Held on the row itself, so it was meant */
        one: (row: ChatRow) => void run({ ids: [row.session_id] }, 1, false, nameOf(row).text),
        /** A chat that is being deleted from here: its event must not be told as news of somebody else */
        isMine: (id: string) => work !== null && (!('ids' in work.target) || work.target.ids.includes(id)),
    };
}
