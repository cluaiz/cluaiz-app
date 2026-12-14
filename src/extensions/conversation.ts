import { SAMPLING_KEYS, type SamplingKey } from '../api/engine/chat/sampling';

export interface Conversation extends Partial<Record<Exclude<SamplingKey, 'max_tokens'>, number>> {
    history?: { role: 'user' | 'assistant'; content: string; images?: string[] }[];
    images?: string[];
    systemPrompt?: string;
    think_mode?: 'auto' | 'off' | 'on';
    reasoning_effort?: string | number;
}

function invalid(): never { throw Error('Invalid chat input'); }

function parseImages(item: unknown): string[] {
    if (!Array.isArray(item) || item.some(url => typeof url !== 'string' ||
        !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(url))) return invalid();
    return [...item];
}

/** Accept data only. Never pass arbitrary Engine options, tool roles, session ids, paths or network URLs. */
export function parseConversation(value: unknown): Conversation {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
    const out: Conversation = {};
    for (const [key, item] of Object.entries(value)) {
        switch (key) {
            case 'history':
                if (!Array.isArray(item)) return invalid();
                out.history = item.map(row => {
                    if (!row || !['user', 'assistant'].includes(row.role) || typeof row.content !== 'string'
                        || Object.keys(row).some(k => !['role', 'content', 'images'].includes(k))) return invalid();
                    if (row.images !== undefined && row.role !== 'user') return invalid();
                    return { role: row.role, content: row.content, ...(row.images ? { images: parseImages(row.images) } : {}) };
                });
                break;
            case 'images':
                out.images = parseImages(item);
                break;
            case 'systemPrompt':
                if (typeof item !== 'string') return invalid();
                out.systemPrompt = item;
                break;
            case 'think_mode':
                if (!['auto', 'on', 'off'].includes(item)) return invalid();
                out.think_mode = item;
                break;
            case 'reasoning_effort':
                if (!(Number.isSafeInteger(item) && item >= 0 && item <= 32768) && !['auto', 'low', 'medium', 'high', 'max'].includes(item)) return invalid();
                out.reasoning_effort = item;
                break;
            default: {
                const field = SAMPLING_KEYS.find(k => k === key);
                if (!field || field === 'max_tokens' || !Number.isFinite(item)) return invalid();
                out[field] = item;
            }
        }
    }
    return out;
}
