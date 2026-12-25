import type { ChatPictures } from '@cluaiz/ui/chat';

/** The pictures of the agents of the last chats, so each agent keeps its own after a reload. */
const KEY = 'cluaiz_agent_faces';
const CHATS = 200;

function read(): [string, ChatPictures][] {
    try {
        const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        return Array.isArray(value) ? value.filter(item => Array.isArray(item) && typeof item[0] === 'string' && item[1] && Object.values(item[1] as object).every(Number.isInteger)) as [string, ChatPictures][] : [];
    } catch { return []; }
}

export const savedPictures = (chatId: string): ChatPictures | undefined => read().find(([id]) => id === chatId)?.[1];

export function savePictures(chatId: string, pictures: ChatPictures): void {
    if (!chatId) return;
    try { localStorage.setItem(KEY, JSON.stringify([[chatId, pictures], ...read().filter(([id]) => id !== chatId)].slice(0, CHATS))); }
    catch { /* no storage: the pictures hold until the page closes */ }
}
