import type { ChatListRowProps, ChatWindowMessage } from '@cluaiz/ui/chat';
import type { ChatMessage, ChatRow, LastMessage } from '../../data/chatRecords.ts';
import { answerText } from '../../data/leadColumns.ts';
import type { Outgoing } from '../../data/messageLog.ts';
import { visitorName } from '../../data/visitorName.ts';

const MINUTE = 60_000, HOUR = 60 * MINUTE;
export const nameOf = (row: ChatRow) => visitorName({ visitor_id: row.visitor_id, name: row.visitor_name, phone: row.visitor_phone, email: row.visitor_email });
/** Seen in the last two minutes */
export const isOnline = (row: Pick<ChatRow, 'last_seen_at'>, now: number): boolean => row.last_seen_at !== null && now - row.last_seen_at < 2 * MINUTE;
const midnight = (at: number): number => new Date(at).setHours(0, 0, 0, 0);
/** Whole days between two moments by the calendar, also over a change of the clock */
const daysAgo = (at: number, now: number): number => Math.round((midnight(now) - midnight(at)) / (24 * HOUR));
export const clock = (at: number): string => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const date = (at: number, now: number): string => new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short', ...(new Date(at).getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }) });

/** Short, for the end of a row */
export function ago(at: number, now: number): string {
    const past = Math.max(0, now - at), days = daysAgo(at, now);
    if (past < MINUTE) return 'now';
    if (past < HOUR) return `${Math.floor(past / MINUTE)} min`;
    if (days < 1) return clock(at);
    return days === 1 ? 'Yesterday' : date(at, now);
}
/** The same inside a sentence: "Last seen 40 min ago" */
export function agoWords(at: number, now: number): string {
    const text = ago(at, now);
    return text === 'Yesterday' ? 'yesterday' : text.endsWith(' min') ? `${text} ago` : text;
}
export function lasted(from: number, now: number): string {
    const minutes = Math.max(1, Math.floor((now - from) / MINUTE));
    return minutes < 60 ? `${minutes} min` : minutes < 24 * 60 ? `${Math.floor(minutes / 60)} h` : `${Math.floor(minutes / 1440)} d`;
}
export const dayName = (at: number, now: number): string => { const days = daysAgo(at, now); return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : date(at, now); };

/** The path is what the team knows a page by; anything else is shown as it came */
export function pageName(url: string): string { try { return new URL(url).pathname; } catch { return url; } }

/** A day of a form, `YYYY-MM-DD`: it has no time zone, so it must not move by one */
export function dayText(day: string): string {
    const at = /^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T00:00:00`) : null;
    return at && !Number.isNaN(at.getTime()) ? at.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : day;
}
export function languageName(code: string): string { try { return new Intl.DisplayNames([], { type: 'language' }).of(code) ?? code; } catch { return code; } }

const KIND: Partial<Record<LastMessage['kind'], string>> = { file: 'Sent a file', voice: 'Voice message', form: 'Sent a form' };
const wordsOf = (message: LastMessage): string => message.text.trim() || KIND[message.kind] || '';

const teamName = (message: Pick<LastMessage, 'sender_user_id' | 'sender_name'>, me: string): string => (message.sender_user_id === me ? 'You' : message.sender_name || 'Team');

export function rowView(row: ChatRow, me: string, now: number): Omit<ChatListRowProps, 'onOpen'> & { /** `title` is a real name, for a list that shows an avatar */ named: boolean } {
    const { text: title, known } = nameOf(row), last = row.last_message, by = last?.sender === 'ai' ? 'AI' : last?.sender === 'operator' ? teamName(last, me) : undefined;
    return {
        title, named: known && Boolean(row.visitor_name?.trim()), online: isOnline(row, now), time: ago(row.last_activity_at, now),
        // A hit in the name is seen in the name
        ...(row.match && row.match.text !== title ? { text: row.match.text, hits: row.match.ranges } : { text: last ? wordsOf(last) : 'No messages yet', by, delivery: by ? last?.delivery : undefined }),
        unread: row.unread_operator_count, waiting: row.mode === 'handoff' && row.waiting_since !== null ? lasted(row.waiting_since, now) : undefined,
        pinned: row.pinned_at !== null, favourite: row.favourite, tags: row.tags, archived: row.archived_at !== null,
    };
}

function eventText(message: ChatMessage): string {
    const who = message.sender_name || 'Somebody of the team';
    switch (message.event) {
        case 'claimed': return `${who} joined. The AI is paused.`;
        case 'released': return `${who} gave the chat back to the AI.`;
        case 'assigned': return `${who} gave the chat to a team member. The AI is paused.`;
        case 'closed': return `${who} closed the chat.`;
        case 'opened': return `${who} opened the chat again.`;
        case 'handoff_requested': return 'The visitor asked for a person.';
        case 'handoff_timeout': return 'Nobody answered in time. The AI goes on.';
        default: return message.text;
    }
}

/** One message of the server as the chat window draws it: the visitor on the left, the AI and the team on the right */
export function toWindowMessage(message: ChatMessage): ChatWindowMessage {
    const base = { id: message.id, date: message.created_at, time: clock(message.created_at) };
    if (message.kind === 'system' || message.sender === 'system') return { ...base, role: 'assistant', system: true, text: eventText(message), time: undefined };
    const visitor = message.sender === 'visitor';
    return {
        ...base, role: visitor ? 'assistant' : 'user', text: message.deleted ? 'This message was deleted.' : message.text,
        from: { kind: visitor ? 'visitor' : message.sender === 'ai' ? 'ai' : 'team', name: visitor || message.sender === 'ai' ? undefined : message.sender_name },
        delivery: message.kind === 'note' ? undefined : message.delivery, privateNote: message.kind === 'note' || undefined,
        form: message.form && { title: message.form.title, rows: message.form.answers.map(answer => ({ label: answer.label, value: answer.kind === 'date' ? dayText(answerText(answer.value)) : answerText(answer.value) })) },
        attachments: message.deleted ? undefined : message.attachments?.map(({ id, name, size, type, url, seconds }) => ({ id, name, size, type, previewUrl: url, seconds })),
        reactions: message.reactions && Object.keys(message.reactions).filter(emoji => message.reactions![emoji].length),
        replyTo: message.reply_to && { from: message.reply_to.sender_name, text: message.reply_to.text },
    };
}
const drawn = new WeakMap<ChatMessage, ChatWindowMessage>();
/** The same object for the same message, so the window draws only what is new */
function known(message: ChatMessage): ChatWindowMessage {
    let made = drawn.get(message);
    if (!made) drawn.set(message, made = toWindowMessage(message));
    return made;
}

/** The heading a row stands under, as in the App's chat list; pinned chats are first and have their own */
export function groupName(row: Pick<ChatRow, 'pinned_at' | 'last_activity_at'>, now: number): string {
    if (row.pinned_at !== null) return 'Pinned';
    const days = daysAgo(row.last_activity_at, now);
    return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days <= 7 ? 'Previous 7 days' : 'Older';
}

/** All messages with a line where a day begins; our own that are on their way stand at the end. Notes of the team are in the details, never between what the visitor reads. */
export function windowMessages(messages: readonly ChatMessage[], outgoing: readonly Outgoing[], myName: string, now: number, retry: (id: string) => void): ChatWindowMessage[] {
    const rows: ChatWindowMessage[] = [];
    let day = '';
    const add = (at: number, row: ChatWindowMessage) => {
        const name = dayName(at, now);
        if (name !== day) rows.push({ id: `day-${midnight(at)}`, role: 'assistant', system: true, text: day = name });
        rows.push(row);
    };
    for (const message of messages) if (message.kind !== 'note') add(message.created_at, known(message));
    for (const one of outgoing) add(one.at, {
        id: one.id, role: 'user', text: one.text, from: { kind: 'team', name: myName }, time: clock(one.at), date: one.at,
        delivery: one.state === 'failed' ? undefined : one.state, failed: one.state === 'failed' || undefined, onRetry: one.state === 'failed' ? () => retry(one.id) : undefined,
    });
    return rows;
}

/** Who answers this chat now, and whether `me` may write in it */
export function whoAnswers(row: ChatRow, me: string, now: number): { mine: boolean; other: boolean; text: string } {
    const mine = row.mode === 'human' && row.assignee_user_id === me, other = row.mode === 'human' && !mine && row.assignee_user_id !== null;
    if (mine) return { mine, other, text: 'You answer this chat.' };
    if (other) return { mine, other, text: `${row.assignee_name || 'Somebody else'} answers this chat.` };
    if (row.mode === 'handoff') return { mine, other, text: row.waiting_since !== null ? `This visitor has waited ${lasted(row.waiting_since, now)} for a person.` : 'This visitor waits for a person.' };
    return { mine, other, text: 'The AI answers this chat.' };
}
