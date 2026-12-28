import { isChat, type SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import type { Home } from '../../../api/engine/automation';
import type { Filters } from '../automationRoute';

/** An agent that belongs to one chat, as the Engine's session list knows it */
export interface Helper {
    /** Its own conversation: `<chat>/agents/<name>`, deeper for an agent inside another */
    id: string;
    chatId: string;
    /** How `agents.get` names it in the chat: `reviewer`, `reviewer/reader` */
    path: string;
    name: string;
    /** The agent it is inside of */
    inside?: string;
    /** The chat, when it is in the chat list; a run of an automation can have agents too */
    chat?: SessionHeader;
    /** Where the chat is; `undefined`: not known */
    home?: Home;
    updated?: string;
}

const INSIDE = '/agents/';

/** The helper agents among the sessions, the last changed first. Their place is the place of their chat: their own header has none. */
export function helpersFrom(sessions: SessionHeader[]): { helpers: Helper[]; chats: SessionHeader[] } {
    const newest = [...sessions].sort((a, b) => (b.updated ?? '').localeCompare(a.updated ?? ''));
    const chats = newest.filter(isChat), byId = new Map(chats.map(chat => [chat.id, chat]));
    const helpers = newest.flatMap((session): Helper[] => {
        const [chatId, ...names] = session.id.split(INSIDE);
        if (session.kind !== 'agent' || !names.length || names.some(name => !name)) return [];
        const chat = byId.get(chatId), leaf = names[names.length - 1];
        return [{ id: session.id, chatId, path: names.join('/'), name: session.title || leaf, updated: session.updated,
            ...(names.length > 1 && { inside: names[names.length - 2] }), ...(chat && { chat, home: chat.project_id ?? null }) }];
    });
    return { helpers, chats };
}

export const chatTitle = (chat?: SessionHeader) => chat ? chat.title || 'Chat without a name' : 'Not in the chat list';

/** Words must all be in the name, the chat or the place */
export function filterHelpers(helpers: Helper[], filters: Filters, scope: { all: boolean; home: Home }, nameOf: (home: Home) => string): Helper[] {
    const words = (filters.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    return helpers.filter(helper => (scope.all || helper.home === scope.home)
        && (text => words.every(word => text.includes(word)))(`${helper.name} ${helper.path} ${chatTitle(helper.chat)} ${helper.home === undefined ? '' : nameOf(helper.home)}`.toLowerCase()));
}

/** The chats a new helper can be made in, for the words typed: all that fit, the last used first */
export function findChats(chats: SessionHeader[], query: string, nameOf: (home: Home) => string): SessionHeader[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return chats.filter(chat => { const text = `${chatTitle(chat)} ${nameOf(chat.project_id ?? null)}`.toLowerCase(); return words.every(word => text.includes(word)); });
}

/** The name as the Engine takes it: letters, digits, _ and - */
export const helperName = (text: string) => text.trim().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 60);
