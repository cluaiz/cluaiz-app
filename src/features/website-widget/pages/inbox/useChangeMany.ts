import { useRef, useState } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import type { ChatChange, ChatRow } from '../../data/chatRecords.ts';
import type { ChangeResult, Target } from '../../data/page.ts';
import type { WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { changedWords, changingWords, undoIds } from './changeMany.ts';
import { nameOf } from './inboxText.ts';
import { useQuestion } from './useQuestion.ts';

export interface ChangeManyOptions {
    source: WidgetSource;
    /** Changes chosen chats: shown at once, taken back when the server refuses */
    apply(target: Target, covers: (id: string) => boolean, wanted: ChatChange): Promise<ChangeResult>;
    /** The newest copy of a chosen chat, as it is before the change */
    before(id: string): ChatRow | undefined;
    /** These chats came back into the list */
    onBack(ids: string[]): void;
    /** The list has to be read from the start: which chats changed is not known here */
    onReadAgain(): void;
    /** The server did it, so the selection is over */
    onEnd(): void;
}

/** Archive, Read and Label for the selected chats: the question before many, the work, and what is said about the result */
export function useChangeMany({ source, apply, before, onBack, onReadAgain, onEnd }: ChangeManyOptions) {
    const [busy, setBusy] = useState<string | null>(null), running = useRef(false), { question, ask, close } = useQuestion(source, 'archived');

    const undo = async (ids: string[], wanted: ChatChange) => {
        try {
            const { failed } = await apply({ ids }, id => ids.includes(id), wanted), refused = new Set(failed.map(row => row.id));
            onBack(ids.filter(id => !refused.has(id)));
            const { problem } = changedWords(wanted, { updated: ids.length - failed.length, failed });
            if (problem) toast.error(problem);
        } catch (error) { toast.error(`Nothing was taken back. ${problemText(error)}`); }
    };
    const run = async (target: Target, wanted: ChatChange, count: number | null) => {
        if (running.current) return;
        running.current = true;
        const ids = 'ids' in target ? new Set(target.ids) : null, was = new Map(ids && [...ids].flatMap(id => { const row = before(id); return row ? [[id, row] as const] : []; }));
        const slow = setTimeout(() => setBusy(changingWords(wanted, count)), 300);
        try {
            // What matches is known only to the server, so nothing is drawn before it has answered
            const answer = ids ? await apply(target, id => ids.has(id), wanted) : await source.updateChats(target, wanted);
            const one = ids?.size === 1 ? was.get([...ids][0]) : undefined, said = changedWords(wanted, answer, one && nameOf(one).text);
            const back = wanted.archived === undefined ? null : undoIds(target, wanted.archived, id => was.get(id), answer);
            if (!ids) onReadAgain();
            if (said.done) toast.success(said.done, back?.length ? { action: { label: 'Undo', variant: 'secondary', onClick: () => void undo(back, { archived: !wanted.archived }) } } : undefined);
            if (said.problem) toast.error(said.problem);
            onEnd();
        } catch (error) {
            toast.error(ids ? `${ids.size === 1 ? 'The chat was' : 'The chats were'} not changed. ${problemText(error)}` : `This stopped. ${problemText(error)} The server may have changed some of the chats; the list shows what is there now.`);
            // The answer was lost, not always the work
            if (!ids) onReadAgain();
        } finally {
            clearTimeout(slow);
            running.current = false;
            setBusy(null);
        }
    };
    return {
        busy, question, ask: (target: Target) => ask(target, true), close, run,
        confirm: (wanted: ChatChange) => { if (question?.count) { close(); void run(question.target, wanted, question.count); } },
    };
}
