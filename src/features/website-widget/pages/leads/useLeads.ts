import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { FormAttempt, Lead, LeadForm, LeadView, Stage } from '../../data/leadRecords.ts';
import type { ListState, PagedOptions } from '../../data/listState.ts';
import { queryKey, type ListQuery } from '../../data/page.ts';
import { PagedList } from '../../data/pagedList.ts';
import type { Versioned } from '../../data/rowChanges.ts';
import { NotSupported, type WidgetSource } from '../../data/source.ts';
import { inStage, isInStage, type LeadsChoice } from './leadsQuery.ts';

export type LeadList = PagedList<Lead, ListQuery<LeadView>>;
export type AttemptList = PagedList<FormAttempt, ListQuery>;

/** A list that asks again when the question changes. Without a question nothing is read. */
function usePaged<Row extends Versioned, Query extends ListQuery>(options: Omit<PagedOptions<Row, Query>, 'query'>, query: Query | null): PagedList<Row, Query> | null {
    const made = useRef<PagedList<Row, Query> | null>(null), words = useRef('');
    const [list, setList] = useState<PagedList<Row, Query> | null>(null);
    useEffect(() => {
        if (!query) return;
        if (!made.current) {
            made.current = new PagedList({ ...options, query });
            words.current = query.search;
            made.current.start();
            setList(made.current);
            return;
        }
        const typed = words.current !== query.search && query.search !== '';
        words.current = query.search;
        made.current.ask(query, typed);
    }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => () => { made.current?.stop(); made.current = null; }, []);
    return query ? list : null;
}

export const useLeadList = (source: WidgetSource, query: ListQuery<LeadView> | null): LeadList | null =>
    usePaged<Lead, ListQuery<LeadView>>({ read: (request, signal) => source.leads(request, signal), idOf: row => row.id }, query);
export const useAttemptList = (source: WidgetSource, query: ListQuery | null): AttemptList | null =>
    usePaged<FormAttempt, ListQuery>({ read: (request, signal) => source.formAttempts(request, signal), idOf: row => row.id }, query);

const NO_LIST = { subscribe: () => () => undefined, state: () => null };
export function useListState(list: { subscribe: (listener: () => void) => () => void; state: () => ListState } | null): ListState | null {
    const { subscribe, state } = list ?? NO_LIST;
    return useSyncExternalStore<ListState | null>(subscribe, state);
}

/** One list for each stage. `version` goes up when any of them changes. */
export function useStageLists(source: WidgetSource, query: ListQuery<LeadView> | null, stages: readonly Stage[]): { lists: ReadonlyMap<string, LeadList>; version: number } {
    const key = query && JSON.stringify([queryKey(query), stages.map(stage => stage.id)]);
    const [version, setVersion] = useState(0), [lists, setLists] = useState<ReadonlyMap<string, LeadList>>(new Map());
    const words = useRef(query?.search ?? '');
    useEffect(() => {
        if (!query) { setLists(new Map()); return; }
        const typed = words.current !== query.search && query.search !== '';
        words.current = query.search;
        let made: LeadList[] = [];
        const timer = setTimeout(() => {
            const next = new Map(stages.map(stage => [stage.id, new PagedList<Lead, ListQuery<LeadView>>({
                query: inStage(query, stage.id), read: (request, signal) => source.leads(request, signal), idOf: row => row.id, fits: row => isInStage(row, stage.id),
            })]));
            made = [...next.values()];
            for (const list of made) { list.subscribe(() => setVersion(one => one + 1)); list.start(); }
            setLists(next);
        }, typed ? 250 : 0);
        return () => { clearTimeout(timer); for (const list of made) list.stop(); };
    }, [source, key]); // eslint-disable-line react-hooks/exhaustive-deps
    return { lists, version };
}

/** The forms of the widget; null while they are read. Without them the leads are still shown: `known` is false when the server did not say which forms there are, and `failed` says that they could not be read. */
export function useForms(source: WidgetSource | null): { forms: LeadForm[] | null; known: boolean; failed: boolean; again(): void } {
    const [forms, setForms] = useState<LeadForm[] | null>(null), [known, setKnown] = useState(false), [failed, setFailed] = useState(false), [round, setRound] = useState(0);
    useEffect(() => {
        if (!source) return;
        const stop = new AbortController();
        source.leadForms(stop.signal).then(found => { if (!stop.signal.aborted) { setForms(found); setKnown(true); setFailed(false); } }, error => { if (!stop.signal.aborted) { setForms(now => now ?? []); setFailed(!(error instanceof NotSupported)); } });
        return () => stop.abort();
    }, [source, round]);
    return { forms, known, failed, again: useCallback(() => setRound(one => one + 1), []) };
}

/** Leads of each form and stage for the present question. Nothing is shown for a server that does not count. */
export function useLeadCounts(source: WidgetSource, query: ListQuery<LeadView> | null, by: 'form' | 'stage', round: number): Record<string, number> {
    const [counts, setCounts] = useState<Record<string, number>>({}), key = query && queryKey(query);
    useEffect(() => {
        setCounts({});
    }, [key]);
    useEffect(() => {
        if (!query) return;
        const stop = new AbortController(), { sort: _sort, ...asked } = query;
        const timer = setTimeout(() => { source.leadCounts(asked, [by], stop.signal).then(found => { if (!stop.signal.aborted) setCounts(found[by] ?? {}); }, () => undefined); }, 300);
        return () => { clearTimeout(timer); stop.abort(); };
    }, [source, key, by, round]); // eslint-disable-line react-hooks/exhaustive-deps
    return counts;
}

export interface ColumnChoice { hidden: string[]; widths: Record<string, number> }
const KEEP_IN = 'widget-leads-columns', NOTHING: ColumnChoice = { hidden: [], widths: {} };
function kept(): Record<string, ColumnChoice> {
    try { return JSON.parse(localStorage.getItem(KEEP_IN) ?? '{}') ?? {}; } catch { return {}; }
}
/** Hidden columns and widths, kept on this computer for each form */
export function useColumnChoice(form: string): [ColumnChoice, (change: Partial<ColumnChoice>) => void] {
    const [all, setAll] = useState(kept);
    const choice = useMemo(() => ({ ...NOTHING, ...all[form] }), [all, form]);
    const change = useCallback((next: Partial<ColumnChoice>) => setAll(now => {
        const changed = { ...now, [form]: { ...NOTHING, ...now[form], ...next } };
        try { localStorage.setItem(KEEP_IN, JSON.stringify(changed)); } catch { /* it is kept until the page is closed */ }
        return changed;
    }), [form]);
    return [choice, change];
}

export interface SavedView { id: string; name: string; choice: LeadsChoice }
const VIEWS_IN = 'widget-leads-views';
function keptViews(): SavedView[] {
    try { const kept = JSON.parse(localStorage.getItem(VIEWS_IN) ?? '[]'); return Array.isArray(kept) ? kept.filter(one => one?.id && one.name && one.choice?.period) : []; } catch { return []; }
}
/** Views the user saved, kept on this computer: the server has no place for them */
export function useSavedViews(): { views: SavedView[]; save: (name: string, choice: LeadsChoice) => void; remove: (id: string) => void } {
    const [views, setViews] = useState(keptViews);
    const keep = (next: SavedView[]) => { setViews(next); try { localStorage.setItem(VIEWS_IN, JSON.stringify(next)); } catch { /* it is kept until the page is closed */ } };
    return { views, save: (name, choice) => keep([...views.filter(one => one.name !== name), { id: `own-${Date.now()}`, name, choice }]), remove: id => keep(views.filter(one => one.id !== id)) };
}
