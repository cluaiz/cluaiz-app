import type { InlineChipData, InlinePromptInputHandle } from './InlinePromptInput';

/** The field's content as it is sent. A chip is written in its text as `@[path]`, `@[folder/]`, `@[path:L1-L2]`, `@[skill]` or `"quote"`. */
export type FieldContent = ReturnType<InlinePromptInputHandle['getSerializedContent']>;

/** Sent content as texts and chips again. A tag that names no file or skill of the content was typed, and stays text. */
export function fieldParts({ text, files, skills, quotes = [] }: FieldContent): (string | Omit<InlineChipData, 'id'>)[] {
    for (const [at, { quote, messageIndex }] of quotes.entries()) {
        const from = text.indexOf(`"${quote}"`);
        if (from < 0) continue;
        const behind = text.slice(from + quote.length + 2).replace(/^[ \u00A0]+/, '');
        return [...fieldParts({ text: text.slice(0, from), files, skills }), { type: 'quote', quote, messageIndex },
            ...fieldParts({ text: behind, files, skills, quotes: quotes.slice(at + 1) })];
    }
    return text.split(/(@\[[^\]]+\][ \u00A0]*)/).filter(Boolean).map(part => {
        const tag = /^@\[(.+)\][ \u00A0]*$/.exec(part)?.[1];
        const file = tag && files.find(item => [item.path, `${item.path}/`, `${item.path}:${item.lineRange}`].includes(tag));
        if (file) return { type: tag.endsWith('/') ? 'folder' : 'file', name: file.name, rawPath: file.path, lineRange: file.lineRange };
        return tag && skills.includes(tag) ? { type: 'skill', name: tag } : part;
    });
}

/** What was written behind a message that has gone out. Text that no longer begins with the message is the user's own and stays whole. */
export function withoutSent(now: string, sent: string): string {
    const text = now.trim(), gone = sent.trim();
    if (!gone || !text.startsWith(gone)) return text;
    const rest = text.slice(gone.length);
    return !rest || /^\s/.test(rest) ? rest.trim() : text;
}
