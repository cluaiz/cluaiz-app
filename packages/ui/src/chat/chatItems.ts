import type React from 'react';

/** One row of a chat menu: the message menu, the chat menu, the + menu or the selection popover. */
export interface ChatMenuItem {
    id: string;
    label: string;
    icon?: React.ComponentType<{ size?: number; className?: string }>;
    /** Runs on click; the menu closes after it. Built-in rows carry their own. */
    onSelect?(): void;
    disabled?: boolean;
    /** A sentence under the row (+ menu only), for example why it is disabled. */
    hint?: string;
    /** Draws the row in --status-error (a destructive action). */
    danger?: boolean;
    /** A line above this row. */
    divider?: boolean;
}

/**
 * The rows of a chat menu as a host sets them: a list in place of the built-in rows, or a function that gets the
 * built-in rows (and the menu's target, such as the message) and returns the rows to draw. Filter to hide a
 * built-in row, sort to reorder, add your own rows with icon, label, onSelect and disabled.
 */
export type ChatMenuItems<A extends unknown[] = []> = ChatMenuItem[] | ((defaults: ChatMenuItem[], ...args: A) => ChatMenuItem[]);

/** The rows to draw: the built-in rows passed through the host's list or function. */
export function resolveChatMenuItems<A extends unknown[]>(defaults: ChatMenuItem[], items: ChatMenuItems<A> | undefined, ...args: A): ChatMenuItem[] {
    if (!items) return defaults;
    return typeof items === 'function' ? items(defaults, ...args) : items;
}

/**
 * The one rule for every ChatWindow element: it is drawn when its show prop is not false and every piece of data
 * or callback it needs is given (not undefined, null or false). An empty list counts as given (the element shows
 * its empty line), so a host hides a part by leaving its data out or by setting its show prop to false.
 */
export function chatPart(show: boolean | undefined, ...needs: unknown[]): boolean {
    return show !== false && needs.every(need => need !== undefined && need !== null && need !== false);
}
