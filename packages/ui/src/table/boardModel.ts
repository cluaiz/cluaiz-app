import type { ReactNode } from 'react';

/** One column of a DataBoard with its own list. */
export interface BoardColumn<Item> {
    id: string;
    /** Name in plain text, for the heading, screen readers and messages. */
    label: string;
    /** Drawn in place of the label, for example a Badge in the colour of the stage. */
    heading?: ReactNode;
    /** How many the server has; null when it does not say, then no number is shown. */
    total?: number | null;
    /** How many cards can be scrolled to now. */
    count: number;
    /** The card at a place, or undefined while it is not loaded. */
    getItem: (index: number) => Item | undefined;
    /** The drawn cards changed: load what is missing in [start, end). */
    onNeedItems?: (start: number, end: number) => void;
    /** The first cards are on their way. */
    loading?: boolean;
    /** Shown in place of the cards while `count` is 0. */
    error?: ReactNode;
}

export interface BoardPlace { col: number; row: number }

/** A card that was picked up, and the column it is over. */
export interface Lifted<Item> { item: Item; key: string; from: string; to: string; by: 'keys' | 'pointer' }

const between = (value: number, most: number) => Math.min(Math.max(0, value), Math.max(0, most));

/** Where a key moves the active card, or null when the key does not move it. `counts`: the cards of each column. */
export function moveCard(place: BoardPlace, key: string, counts: readonly number[], page: number): BoardPlace | null {
    const last = (counts[place.col] ?? 0) - 1;
    const row = (to: number) => ({ col: place.col, row: between(to, last) });
    const col = (to: number) => { const next = between(to, counts.length - 1); return { col: next, row: between(place.row, counts[next] - 1) }; };
    switch (key) {
        case 'ArrowUp': return row(place.row - 1);
        case 'ArrowDown': return row(place.row + 1);
        case 'PageUp': return row(place.row - page);
        case 'PageDown': return row(place.row + page);
        case 'Home': return row(0);
        case 'End': return row(last);
        case 'ArrowLeft': return col(place.col - 1);
        case 'ArrowRight': return col(place.col + 1);
        default: return null;
    }
}
