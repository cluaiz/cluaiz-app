import { useEffect, useMemo, useState } from 'react';
import { ChatSearchField, emptyChatSearchFilters, chatSearchFilterCount, type ChatSearchFilters } from '@cluaiz/ui/chat';
import type { ChatMessage } from '../../../store/chat/types';
import { messageKinds } from '../utils/chatExport';

const HIGHLIGHT = 'chat-search';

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

/** Marks every match of `words` inside the shown messages with the CSS Highlight API (no change to how messages render) */
function markWords(words: string) {
    const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    const HighlightClass = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (!registry || !HighlightClass) return;
    registry.delete(HIGHLIGHT);
    if (!words) return;
    const ranges: Range[] = [], needle = words.toLowerCase();
    document.querySelectorAll('[data-message-index]').forEach(element => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent?.toLowerCase() ?? '';
            for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
                const range = new Range(); range.setStart(node, at); range.setEnd(node, at + needle.length); ranges.push(range);
            }
        }
    });
    registry.set(HIGHLIGHT, new HighlightClass(...ranges));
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

    useEffect(() => {
        const timer = setTimeout(() => markWords(query), 30);
        return () => clearTimeout(timer);
    }, [query, shown]);
    useEffect(() => () => markWords(''), []);

    const hide = active ? `[data-message-index]${shown.map(index => `:not([data-message-index="${index}"])`).join('')}{display:none!important}` : '';
    return <>
        <style>{`::highlight(${HIGHLIGHT}){background-color:color-mix(in srgb, var(--accent-color) 40%, transparent);color:inherit}${hide}`}</style>
        <ChatSearchField value={words} onChange={setWords} filters={filters} onFiltersChange={setFilters} count={shown.length}
            reactions={allReactions} dates={messages.map(message => new Date(message.date))} onClose={onClose} />
    </>;
}
