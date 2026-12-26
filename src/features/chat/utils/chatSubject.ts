import type { SendChatOptions } from '../../../core/engine';

/**
 * What a chat beside a page is about, for example the open chat with a visitor of a website. It is read when a question
 * goes out or a call begins, so it is as new as the page. It is never saved, neither in the chat nor in its settings.
 */
export interface ChatSubject {
    /** For a typed question: joins the user's own system prompt */
    written(): string;
    /** For a call: how to talk and what about, at most 2,048 characters */
    spoken(): string;
}

/** A subject can hold words of strangers, so what the model wants to do with a tool is always asked for */
export const SUBJECT_APPROVAL = 'strict';

/** The options of a request, with the subject in it */
export function withSubject<T extends Pick<SendChatOptions, 'system_prompt' | 'approval_mode'>>(options: T | undefined, subject: ChatSubject | undefined): T | undefined {
    if (!subject) return options;
    return { ...options, system_prompt: [options?.system_prompt, subject.written()].filter(Boolean).join('\n\n'), approval_mode: SUBJECT_APPROVAL } as T;
}
