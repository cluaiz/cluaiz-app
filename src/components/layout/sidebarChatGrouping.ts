import type { ChatSession } from '../../store/chat/useChatStore';

export interface SidebarChatItem {
    id: string;
    projectId?: string;
    /** The section or app the chat was started in (`features/chat/origins`) */
    origin?: string;
    name: string;
    avatar: string;
    time: string;
    message: string;
    tags: string[];
    model?: string;
    modelProvider?: string;
    unread: number;
    pinned: boolean;
    pinnedAt?: number;
    favourite: boolean;
    status: string;
    sent: boolean;
    muted: boolean;
    updatedAt?: number;
    blocked?: boolean;
    isNew?: boolean;
    isUnknown?: boolean;
    archived?: boolean;
}

/** Parses a display timestamp string into a Date for sidebar date grouping. */
export const getChatDate = (timeStr: string): Date => {
    const baseDate = new Date();
    if (timeStr.includes('PM') || timeStr.includes('AM') || timeStr.includes(':')) {
        return baseDate;
    }
    if (timeStr.toLowerCase() === 'yesterday') {
        const yesterday = new Date(baseDate);
        yesterday.setDate(baseDate.getDate() - 1);
        return yesterday;
    }
    const parts = timeStr.split('/');
    if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10);
        const year = parseInt(parts[2], 10);
        return new Date(year, month - 1, day);
    }
    return baseDate;
};

/** The time of a chat in a list without day headings: the clock for today, else the day, so that an old chat does not look like one of today. */
export const chatTimeWithDay = (at: number, now: number): string => {
    const date = new Date(at), today = new Date(now), midnight = (one: Date) => new Date(one.getFullYear(), one.getMonth(), one.getDate()).getTime();
    // Rounded, because a day on which the clock changes has 23 or 25 hours
    const days = Math.round((midnight(today) - midnight(date)) / 86_400_000);
    if (days <= 0) return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    if (days === 1) return 'Yesterday';
    return date.toLocaleDateString([], { day: 'numeric', month: 'short', ...(date.getFullYear() !== today.getFullYear() && { year: 'numeric' }) });
};

/** Groups filtered sidebar chats into date buckets (Today, Yesterday, Previous 7 Days, Older). */
export const groupSidebarChats = (filteredChats: SidebarChatItem[], isOldFilter: boolean) => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
    const startOf7Days = startOfToday - 7 * 24 * 60 * 60 * 1000;

    if (isOldFilter) {
        const groups: { title: string; chats: SidebarChatItem[] }[] = [
            { title: 'Older', chats: [] },
            { title: 'Previous 7 Days', chats: [] },
            { title: 'Yesterday', chats: [] }
        ];
        filteredChats.forEach(chat => {
            const time = chat.updatedAt || (chat.time ? getChatDate(chat.time).getTime() : 0);
            if (time < startOf7Days) groups[0].chats.push(chat);
            else if (time < startOfYesterday) groups[1].chats.push(chat);
            else groups[2].chats.push(chat);
        });
        return groups.filter(g => g.chats.length > 0);
    }

    const dateGroups: { title: string; chats: SidebarChatItem[] }[] = [
        { title: 'Today', chats: [] },
        { title: 'Yesterday', chats: [] },
        { title: 'Previous 7 Days', chats: [] },
        { title: 'Older', chats: [] }
    ];
    filteredChats.forEach(chat => {
        const time = chat.updatedAt || (chat.time ? getChatDate(chat.time).getTime() : 0);
        if (time >= startOfToday) dateGroups[0].chats.push(chat);
        else if (time >= startOfYesterday) dateGroups[1].chats.push(chat);
        else if (time >= startOf7Days) dateGroups[2].chats.push(chat);
        else dateGroups[3].chats.push(chat);
    });
    return dateGroups.filter(g => g.chats.length > 0);
};

/** The id of an origin's tab: a label of the user can have the same name */
export const originTab = (id: string) => `origin:${id}`;

export interface SidebarTab { id: string; label: string }
/**
 * The tabs of the Chats list: All, Pinned (with pinned chats), Old, Archive, Project, then one per place chats were started
 * in (Automation first), then the user's labels. The places in `always` keep their tab when they have no chat; that of another exists
 * only while it has chats that are not archived.
 */
export function chatTabs(chats: SidebarChatItem[], origins: ReadonlyMap<string, string>, labels: string[], inProject = false, always: readonly string[] = []): SidebarTab[] {
    const here = chats.filter(chat => !chat.archived), named = (name: string) => ({ id: name, label: name });
    const base = ['All', ...(here.some(chat => chat.pinned) ? ['Pinned'] : []), 'Old', 'Archive', ...(inProject ? [] : ['Project'])];
    const places = inProject ? [] : [...origins].filter(([id]) => always.includes(id) || here.some(chat => chat.origin === id))
        .sort(([a, name], [b, other]) => Number(b === 'automation') - Number(a === 'automation') || name.localeCompare(other));
    const used = new Set(here.flatMap(chat => chat.tags.map(tag => tag.split(':')[0].toLowerCase())));
    const own = [...new Set(labels.map(label => label.split(':')[0]))].filter(label => label && used.has(label.toLowerCase()) && !base.some(name => name.toLowerCase() === label.toLowerCase()));
    return [...base.map(named), ...places.map(([id, label]) => ({ id: originTab(id), label })), ...own.map(named)];
}

/** Filters and sorts sidebar chats by search query, active tab, and optional project scope. */
export const filterAndSortSidebarChats = (
    chats: SidebarChatItem[],
    searchQuery: string,
    activeFilter: string,
    projectChatsId?: string,
    projectFilter?: string | null,
): SidebarChatItem[] => {
    const filterNorm = activeFilter.toLowerCase();
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const queryNorm = searchQuery.toLowerCase();

    return chats.filter(chat => {
        if (projectChatsId && chat.projectId !== projectChatsId) return false;
        const searchMatches = chat.name.toLowerCase().includes(queryNorm) ||
            chat.message.toLowerCase().includes(queryNorm);
        if (!searchMatches) return false;

        const chatTime = chat.updatedAt || (chat.time ? getChatDate(chat.time).getTime() : 0);
        if (filterNorm === 'all') {
            if (chat.archived) return false;
        } else if (filterNorm === 'project') {
            if (!projectFilter || chat.projectId !== projectFilter || chat.archived) return false;
        } else if (filterNorm.startsWith('origin:')) {
            if (!chat.origin || originTab(chat.origin).toLowerCase() !== filterNorm || chat.archived) return false;
        } else if (filterNorm === 'pinned') {
            if (!chat.pinned || chat.archived) return false;
        } else if (filterNorm === 'favourites') {
            if (!chat.favourite || chat.archived) return false;
        } else if (filterNorm === 'old') {
            if (chatTime >= todayStart.getTime() || chat.archived) return false;
        } else if (filterNorm === 'archive') {
            if (!chat.archived && !chat.tags.some(t => t.toUpperCase().includes('ARCHIVE'))) return false;
        } else {
            const hasTag = chat.tags.some(t => t.split(':')[0].toLowerCase() === filterNorm);
            if (!hasTag) return false;
        }
        return true;
    }).sort((a, b) => {
        if (filterNorm === 'old') {
            const timeA = a.updatedAt || (a.time ? getChatDate(a.time).getTime() : 0);
            const timeB = b.updatedAt || (b.time ? getChatDate(b.time).getTime() : 0);
            return timeA - timeB;
        }
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        if (a.pinned && b.pinned) return (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0);
        return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
    });
};

/** Projects store ChatSession records into lightweight SidebarChatItem rows for rendering. */
export const mapSessionsToSidebarChats = (sessions: Record<string, ChatSession>, originOf?: (chat: ChatSession) => { id: string } | undefined): SidebarChatItem[] => {
    return Object.values(sessions)
        .filter(s => !s.isIncognito && (s.messages.length > 0 || s.messageCount !== 0))
        .map(session => {
            const lastMsg = session.messages && session.messages.length > 0
                ? session.messages[session.messages.length - 1]
                : null;
            const lastUserMsg = session.messages
                ? [...session.messages].reverse().find(m => m.sender === 'user')
                : null;
            const msgDate = lastMsg?.date || (lastMsg as any)?.timestamp || session.createdAt || Date.now();
            let timeStr = '';
            if (msgDate) {
                const d = new Date(msgDate);
                if (!isNaN(d.getTime())) {
                    timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
                }
            }

            let previewMsg = 'New Chat...';
            let isSentByUser = false;
            if (lastMsg) {
                if (lastMsg.sender === 'user') {
                    previewMsg = lastMsg.text?.trim() || 'New Chat...';
                    isSentByUser = true;
                } else if (lastMsg.text?.trim()) {
                    previewMsg = lastMsg.text.trim();
                    isSentByUser = false;
                } else if (lastMsg.thinking || !lastMsg.telemetry) {
                    previewMsg = lastUserMsg?.text?.trim() || 'Thinking...';
                    isSentByUser = Boolean(lastUserMsg);
                } else {
                    previewMsg = lastUserMsg?.text?.trim() || 'New Chat...';
                    isSentByUser = Boolean(lastUserMsg);
                }
            } else if (session.lastMessagePreview) {
                previewMsg = session.lastMessagePreview;
            }

            const lastAssistantMsg = session.messages
                ? [...session.messages].reverse().find(m => m.sender === 'assistant' && m.model)
                : null;
            return {
                id: session.id,
                projectId: session.engineProjectId,
                origin: originOf?.(session)?.id,
                name: session.title?.trim() || 'Untitled chat',
                avatar: session.avatar || '',
                time: timeStr,
                message: previewMsg,
                tags: session.tags || [],
                model: session.model || lastAssistantMsg?.model,
                modelProvider: session.modelProvider || 'local',
                unread: session.unread || 0,
                pinned: session.pinned || false,
                pinnedAt: session.pinnedAt,
                favourite: session.favourite || false,
                status: 'online',
                sent: isSentByUser,
                muted: session.muted || false,
                archived: session.archived || false,
                updatedAt: session.updatedAt || msgDate || Date.now()
            };
        });
};
