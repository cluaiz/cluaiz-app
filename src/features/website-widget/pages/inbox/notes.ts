import type { ChatMessage } from '../../data/chatRecords.ts';

/** Messages in one question, and how many questions are asked before the user has to say "further" */
export const NOTE_PAGE = 100, NOTE_PAGES = 5;

/** The notes of these messages with the known ones: each once, the newest first */
export function joinNotes(known: readonly ChatMessage[], messages: readonly ChatMessage[]): ChatMessage[] {
    const notes = new Map(known.map(note => [note.id, note]));
    for (const message of messages) if (message.kind === 'note') { if (message.deleted) notes.delete(message.id); else notes.set(message.id, message); }
    return [...notes.values()].sort((a, b) => b.created_at - a.created_at);
}
