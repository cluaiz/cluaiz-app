import { useEffect, useRef, useState } from 'react';
import { callProblem } from './engine';
import { findPages, siteProblem, type FoundPage, type SiteDraft } from './crawl';

type SetDraft = (part: (now: SiteDraft) => Partial<SiteDraft>) => void;

/** Looks for the pages of a website and ticks what it finds, as it finds it, except pages set aside. `held`: pages the website has already. Leaving the page stops it and keeps what was found */
export function useFindPages(set: SetDraft, held: string[] = []) {
    const [state, setState] = useState({ busy: false, more: false, error: '' });
    const work = useRef<AbortController | null>(null);
    useEffect(() => () => work.current?.abort(), []);
    const stop = () => { work.current?.abort(); setState({ busy: false, more: true, error: '' }); };
    const find = async (draft: SiteDraft) => {
        const problem = siteProblem(draft);
        if (problem) { setState({ busy: false, more: false, error: problem }); return; }
        work.current?.abort();
        const own = work.current = new AbortController();
        setState({ busy: true, more: false, error: '' });
        set(() => ({ found: [], chosen: [] }));
        const show = (pages: FoundPage[]) => {
            if (own.signal.aborted) return;
            const found = pages.filter(page => !held.includes(page.url));
            // A row the user changed meanwhile stays as it is
            set(now => ({ found, chosen: [...now.chosen, ...found.filter(page => !page.error && !page.aside && !now.found?.some(item => item.url === page.url)).map(page => page.url)] }));
        };
        try {
            const { more } = await findPages(draft, show, own.signal);
            if (!own.signal.aborted) setState({ busy: false, more, error: '' });
        } catch (reason) {
            if (own.signal.aborted) return;
            set(now => now.found?.some(page => !page.error) ? {} : { found: null, chosen: [] });
            setState({ busy: false, more: false, error: callProblem(reason) });
        }
    };
    return { ...state, find, stop, clear: () => { work.current?.abort(); setState({ busy: false, more: false, error: '' }); } };
}
export type FindPages = ReturnType<typeof useFindPages>;
