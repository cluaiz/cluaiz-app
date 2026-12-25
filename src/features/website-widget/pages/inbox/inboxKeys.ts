export type InboxKey = 'next' | 'before' | 'reply' | 'note' | 'archive' | 'search' | 'help';
const NAMES: ReadonlyMap<string, InboxKey> = new Map([['j', 'next'], ['k', 'before'], ['r', 'reply'], ['n', 'note'], ['e', 'archive'], ['/', 'search'], ['?', 'help']]);

/** The place where a reply or a note is written: the mode tabs, the box and its buttons. Letters typed there are words, never keys. */
export const WRITING_AREA = 'data-inbox-writing';
const NOT_FOR_KEYS = `input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [role="listbox"], [${WRITING_AREA}]`;

export interface KeyPress {
    key: string;
    /** Ctrl, Alt or Cmd is held, the browser composes a letter, or somebody else took the press */
    taken: boolean;
    /** Where the focus is */
    target: { closest(selector: string): unknown } | null;
    /** A dialog lies over the page */
    dialogOpen: boolean;
    /** A reply or a note of the open chat has text that was not sent */
    unsentText: boolean;
}

/** What a one-letter key does, or null. While something is being written no key does anything, wherever the focus went: "R" would turn a private note into a reply to the visitor. */
export function inboxKey({ key, taken, target, dialogOpen, unsentText }: KeyPress): InboxKey | null {
    const name = NAMES.get(key.toLowerCase());
    return !name || taken || dialogOpen || unsentText || target?.closest(NOT_FOR_KEYS) ? null : name;
}
