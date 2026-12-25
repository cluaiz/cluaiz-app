import type { ChatWindowMessage } from './ChatWindowMessages';

interface ExportMessage {
    sender: string;
    text: string;
    date?: number | string | Date;
    model?: string | null;
    compaction?: unknown;
    attachments?: { name: string; previewUrl?: string }[];
}
interface ExportSession {
    id?: string;
    title: string;
    createdAt?: unknown;
    updatedAt?: unknown;
    messages: ExportMessage[];
}

const when = (message: ExportMessage) => message.date == null ? '' : new Date(message.date).toISOString();
const safeName = (title: string) => (title || 'chat').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'chat';

/** The chat as Markdown: each message under its sender and time, files listed by name */
export function chatToMarkdown(session: ExportSession): string {
    const lines = [`# ${session.title || 'Chat'}`, '', `Exported ${new Date().toISOString()}`, ''];
    for (const message of session.messages) {
        if (message.compaction) continue;
        lines.push(`## ${message.sender === 'user' ? 'You' : message.sender === 'assistant' ? (message.model || 'Assistant') : 'System'} · ${when(message)}`, '');
        if (message.text) lines.push(message.text, '');
        for (const file of message.attachments ?? []) lines.push(`- Attached: ${file.name}`);
        if (message.attachments?.length) lines.push('');
    }
    return lines.join('\n');
}

/** The chat as JSON: title, times and every message as saved (preview images left out, they are local blobs) */
export function chatToJson(session: ExportSession): string {
    const messages = session.messages.map(message => ({
        ...message, attachments: message.attachments?.map(({ previewUrl: _preview, ...file }) => file),
    }));
    return JSON.stringify({ id: session.id, title: session.title, createdAt: session.createdAt, updatedAt: session.updatedAt, messages }, null, 2);
}

export const chatFileName = (session: ExportSession, extension: 'md' | 'json') => `${safeName(session.title)}.${extension}`;

/** Download the same two formats as the App without persisting browser preview URLs. */
export function downloadChat(messages: ChatWindowMessage[], format: 'markdown' | 'json', title = 'Chat') {
    const session = { title, messages: messages.map(({ role, ...message }) => ({ ...message, sender: role })) };
    const md = format === 'markdown';
    saveFile(chatFileName(session, md ? 'md' : 'json'), md ? chatToMarkdown(session) : chatToJson(session), md ? 'text/markdown' : 'application/json');
}

/** Gives a text to the browser as a downloaded file */
export function saveFile(name: string, text: string, type: string) {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    try { document.body.appendChild(link); link.click(); }
    finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
