import type { ChatCallNote } from '@cluaiz/ui/chat';

const ROLES: Record<string, string> = { stt: 'Speech-to-text', chat: 'The chat model', tts: 'The voice' };
const REASONS: Record<string, string> = { deadline: 'It took too long.', busy: 'The Engine is busy.', model_not_found: 'The model is not installed.', voice_media: 'Its sound could not be used.', worker_failed: 'It stopped with an error.', empty_answer: 'It gave no answer.',
    engine_restarted: 'The Engine was restarted.', agent_not_found: 'There is no such agent.', exceed_context_size_error: 'It was too much text for the model.', provider_error: 'The model provider refused it.', forbidden: 'It is not allowed here.', read_only: 'The chat is read-only.' };
const IN_CHAT = 'The whole answer is in the chat';

/** Why something failed, in words. */
export const reasonText = (reason: string): string => REASONS[reason] ?? (reason ? `Reason: ${reason.replace(/_/g, ' ')}.` : '');

/** The model gave back nothing: no failure, and no silence either. */
export const NO_ANSWER: ChatCallNote = { title: 'No answer came', hint: 'You can go on talking' };

/** The words were understood and the model has written nothing yet. `more`: the user has said something else meanwhile. */
export const waitNote = (more: boolean): ChatCallNote => ({ title: 'Waiting for the model', hint: more ? 'Your words come next' : undefined });

/** The voice of this call can give no work to agents (`no_jobs` of `voice.start`). Undefined: it can, or the Engine does not tell. */
export function noJobsNote(why: { reason?: string; message?: string } | null | undefined): ChatCallNote | undefined {
    if (!why?.reason && !why?.message) return undefined;
    const hint = why.reason === 'needs_2_slots' ? 'Needs 2 chat slots (Engine settings)' : why.message || reasonText(why.reason!);
    return { title: 'This call cannot start agents', hint };
}

/** What the strip says while the report of an agent is written. */
export const reportNote = (data: Record<string, unknown> | null): ChatCallNote =>
    ({ title: data?.status === 'failed' ? 'An agent could not finish' : data?.status === 'input_required' ? 'An agent needs your answer' : 'An agent has a result', hint: data?.title ? String(data.title) : undefined });

/** What the strip says beside "Ready" after a turn that did not go to its end. `data` is that of the Engine's event. `report`: nobody asked, so nothing can be said again. */
export function turnNote(type: string, data: Record<string, unknown> | null, report = false): ChatCallNote | undefined {
    const reason = String(data?.reason ?? ''), why = reasonText(reason);
    switch (type) {
        case 'voice.repeat': return { title: 'That was not clear', hint: 'Say it again' };
        case 'voice.shortened':
            if (data?.role === 'chat') return { title: 'The answer ended early', hint: `${why} What was written is in the chat`.trim(), failed: true };
            return reason === 'too_long'
                ? { title: 'Only the beginning was spoken', hint: IN_CHAT }
                : { title: 'The voice stopped half way', hint: `${why} ${IN_CHAT}`.trim(), failed: true };
        case 'voice.text_only':
            if (reason === 'nothing_to_speak') return { title: 'Nothing to read aloud', hint: IN_CHAT };
            if (reason === 'unsupported_language') return { title: 'The voice does not speak this language', hint: IN_CHAT };
            return { title: 'The answer could not be spoken', hint: `${why} ${IN_CHAT}`.trim(), failed: true };
        case 'voice.error': return ['empty_answer', 'only_thought'].includes(reason) ? NO_ANSWER : { title: `${ROLES[String(data?.role)] ?? 'The turn'} failed`, hint: [why, data?.retryable && !report ? 'You can say it again.' : ''].filter(Boolean).join(' '), failed: true };
        default: return undefined;
    }
}
