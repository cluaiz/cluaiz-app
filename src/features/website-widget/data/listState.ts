import type { ListQuery, PageAnswer, PageRequest } from './page.ts';

export interface ListState {
    /** `unsupported`: the server lacks a method or parameter this question needs. Never drawn as an empty list. */
    phase: 'loading' | 'ready' | 'error' | 'unsupported';
    error?: Error;
    /** Rows that can be scrolled to now; more come while `ended` is false */
    count: number;
    ended: boolean;
    total: number | null;
    /** The user is still typing: the rows belong to the question before */
    waiting: boolean;
    /** A page after the first could not be read; `retry` reads it again */
    pageError?: Error;
    /** Rows that are new and not in the list yet; `freshIsLeast`: there may be more */
    fresh: number;
    freshIsLeast: boolean;
    /** The list changed on the server in a place that was read again: `showNew` puts it in order */
    changed: boolean;
}

export interface PagedOptions<Row, Query extends ListQuery> {
    read: (request: Query & PageRequest, signal: AbortSignal) => Promise<PageAnswer<Row>>;
    idOf: (row: Row) => string;
    query: Query;
    /** Copies into a newer row what belongs to the question and not to the row, such as the marked search hit */
    carry?: (newer: Row, read: Row) => Row;
    /** A changed row that is not in this list any more, such as an archived chat in "All", is not drawn */
    fits?: (row: Row, query: Query) => boolean;
    limit?: number;
    searchWaitMs?: number;
}

export const START: ListState = { phase: 'loading', count: 0, ended: false, total: null, waiting: false, fresh: 0, freshIsLeast: false, changed: false };
