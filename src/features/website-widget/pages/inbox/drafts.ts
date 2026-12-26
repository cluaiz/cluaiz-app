export type WriteMode = 'reply' | 'note';
/** What was typed and not sent, by chat and kind; it stays while the Inbox is open */
export type Drafts = Map<string, string>;
export const draftPlace = (id: string, mode: WriteMode): string => `${id}:${mode}`;
/** A reply or a note of this chat was begun and not sent */
export const hasDraft = (drafts: Drafts, id: string): boolean => (['reply', 'note'] as const).some(mode => Boolean(drafts.get(draftPlace(id, mode))?.trim()));
/** Chats that were deleted: what comes too late for them is not kept */
const gone = new WeakMap<Drafts, Set<string>>();
/** The chat was deleted, so what was typed for it goes too */
export function forgetDrafts(drafts: Drafts, id: string): void {
    for (const mode of ['reply', 'note'] as const) drafts.delete(draftPlace(id, mode));
    gone.set(drafts, (gone.get(drafts) ?? new Set<string>()).add(id));
}
/** The chats that something was typed for */
export const chatsWithDraft = (drafts: Drafts): string[] => [...new Set([...drafts.keys()].map(place => place.slice(0, place.lastIndexOf(':'))))];
/** A message that could not be sent is a draft again when its chat is left, so that it is not lost */
export function keepUnsent(drafts: Drafts, id: string, messages: readonly { text: string; note: boolean }[]): void {
    if (gone.get(drafts)?.has(id)) return;
    for (const { text, note } of messages) {
        const place = draftPlace(id, note ? 'note' : 'reply'), typed = drafts.get(place);
        drafts.set(place, typed?.trim() ? `${text}\n${typed}` : text);
    }
}
