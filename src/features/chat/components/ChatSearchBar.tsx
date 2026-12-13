import { useMemo, useState } from 'react';
import { ChatSearchField, useChatSearchHighlight, emptyChatSearchFilters, chatSearchFilterCount, type ChatSearchFilters } from '@cluaiz/ui/chat';
import type { ChatMessage } from '../../../store/chat/types';
import { messageKinds } from '../utils/chatExport';

function matches(message: ChatMessage, words: string, f: ChatSearchFilters) {
    if (message.compaction) return false;
    if (words && !message.text.toLowerCase().includes(words.toLowerCase())) return false;
    if (f.starred && !message.isStarred) return false;
    if (f.reactions.size && !(message.reactions ?? []).some(reaction => f.reactions.has(reaction))) return false;
    if (f.kinds.size) { const has = messageKinds(message); if (![...f.kinds].some(kind => has.has(kind))) return false; }
    if (f.range?.from) {
        const day = new Date(message.date); day.setHours(0, 0, 0, 0);
        if (day < new Date(f.range.from.toDateString()) || day > new Date((f.range.to ?? f.range.from).toDateString())) return false;
    }
    return true;
}

/**
 * Search inside the open chat: the field and filter menu are @cluaiz/ui ChatSearchField; this file matches the
 * messages. Messages that do not match are hidden in place (a style rule on `data-message-index`), so the chat
 * itself is the result list.
 */
export function ChatSearchBar({ messages, onClose }: { messages: ChatMessage[]; onClose(): void }) {
    const [words, setWords] = useState('');
    const [filters, setFilters] = useState<ChatSearchFilters>(emptyChatSearchFilters);
    const allReactions = useMemo(() => [...new Set(messages.flatMap(message => message.reactions ?? []))], [messages]);
    const query = words.trim();
    const active = Boolean(query) || chatSearchFilterCount(filters) > 0;
    const shown = useMemo(() => active
        ? messages.flatMap((message, index) => matches(message, query, filters) ? [index] : []) : [],
    [messages, active, query, filters]);

    const marks = useChatSearchHighlight({ query, shown, active });
    return <>
        {marks}
        <ChatSearchField value={words} onChange={setWords} filters={filters} onFiltersChange={setFilters} count={shown.length}
            reactions={allReactions} dates={messages.map(message => new Date(message.date))} onClose={onClose} />
    </>;
}
