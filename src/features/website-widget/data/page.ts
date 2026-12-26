/** One question to a list, the same for chats, leads and unfinished forms. Names are those of the server (`.agent/plans/2026-12-25-widget-server-needs-*.md`). */

export type Filter =
    | { field: string; op: 'in'; values: string[] }
    /** `from` and `to` belong to the range; days are `YYYY-MM-DD`, times are milliseconds */
    | { field: string; op: 'range'; from?: string | number; to?: string | number }
    | { field: string; op: 'is'; value: boolean }
    /** Has any value, or has none */
    | { field: string; op: 'filled'; value: boolean }
    | { field: string; op: 'starts'; value: string };

export interface Sort { field: string; dir: 'asc' | 'desc' }

/** What the user chose. A lead's own answers are the fields `answers.<field_id>`. */
export interface ListQuery<View extends string = string> {
    view: View;
    filters: Filter[];
    search: string;
    /** null: the server's own order */
    sort: Sort | null;
    /** Leads and unfinished forms; without it all forms */
    form_id?: string;
}

export interface PageRequest<View extends string = string> extends ListQuery<View> {
    /** null: the first page. A cursor stays usable, because far pages are dropped and read again */
    cursor: string | null;
    limit: number;
}

export interface PageAnswer<Row> {
    rows: Row[];
    nextCursor: string | null;
    /** null: the server does not know it; then no number is shown */
    total: number | null;
}

/** The rows a change is for: the chosen ones, or everything that matches except some */
export type Target = { ids: string[] } | { matching: Partial<Omit<ListQuery, 'sort'>>; except: string[] };

/** What a change for many rows did. `failed` rows are as they were. */
export interface ChangeResult { updated: number; failed: { id: string; reason: string }[] }

/** What deleting did. `failed` rows are still there. */
export interface DeleteResult { deleted: number; failed: { id: string; reason: string }[] }

export const PAGE_SIZE = 100;

/** Equal for two questions with the same answer, whatever the order of the filters */
export const queryKey = (query: ListQuery): string => JSON.stringify([
    query.view, query.form_id ?? null, query.search.trim(), query.sort && [query.sort.field, query.sort.dir],
    query.filters.map(filter => JSON.stringify(Object.entries(filter).sort(([a], [b]) => (a < b ? -1 : 1)))).sort(),
]);
