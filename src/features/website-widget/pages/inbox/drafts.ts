export type WriteMode = 'reply' | 'note';
/** What was typed and not sent, by chat and kind; it stays while the Inbox is open */
export type Drafts = Map<string, string>;
export const draftPlace = (id: string, mode: WriteMode): string => `${id}:${mode}`;
/** A reply or a note of this chat was begun and not sent */
export const hasDraft = (drafts: Drafts, id: string): boolean => (['reply', 'note'] as const).some(mode => Boolean(drafts.get(draftPlace(id, mode))?.trim()));
/** A message that could not be sent is a draft again when its chat is left, so that it is not lost */
export function keepUnsent(drafts: Drafts, id: string, messages: readonly { text: string; note: boolean }[]): void {
    for (const { text, note } of messages) {
        const place = draftPlace(id, note ? 'note' : 'reply'), typed = drafts.get(place);
        drafts.set(place, typed?.trim() ? `${text}\n${typed}` : text);
    }
}
