import type { ChatMessage } from '../../../store/chat/types';

/** How the Engine begins the line before a result that is meant for the model (`voice.job_*.md` of its prompts). */
const FOR_MODEL = '[Background job]';

/** What the user reads of a message. The message itself keeps the line for the model: a request sends the text as the Engine logged it. */
export function jobText({ job, text = '' }: Pick<ChatMessage, 'job' | 'text'>): string {
    if (!job || !text.startsWith(FOR_MODEL)) return text;
    const end = text.indexOf('\n\n');
    return end < 0 ? '' : text.slice(end + 2);
}
