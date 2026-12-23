import type { ChatCallNote } from '@cluaiz/ui/chat';

const ROLES: Record<string, string> = { stt: 'Speech-to-text', chat: 'The chat model', tts: 'The voice' };
const REASONS: Record<string, string> = { deadline: 'It took too long.', busy: 'The Engine is busy.', model_not_found: 'The model is not installed.', voice_media: 'Its sound could not be used.', worker_failed: 'It stopped with an error.', empty_answer: 'It gave no answer.' };
const IN_CHAT = 'The whole answer is in the chat';

/** What the strip says beside "Ready" after a turn that did not go to its end. `data` is that of the Engine's event. */
export function turnNote(type: string, data: Record<string, unknown> | null): ChatCallNote | undefined {
    const reason = String(data?.reason ?? ''), why = REASONS[reason] ?? (reason ? `Reason: ${reason.replace(/_/g, ' ')}.` : '');
    switch (type) {
        case 'voice.repeat': return { title: 'That was not clear', hint: 'Hold the button and say it again' };
        case 'voice.shortened':
            if (data?.role === 'chat') return { title: 'The answer ended early', hint: `${why} What was written is in the chat`.trim(), failed: true };
            return reason === 'too_long'
                ? { title: 'Only the beginning was spoken', hint: IN_CHAT }
                : { title: 'The voice stopped half way', hint: `${why} ${IN_CHAT}`.trim(), failed: true };
        case 'voice.text_only':
            if (reason === 'nothing_to_speak') return { title: 'Nothing to read aloud', hint: IN_CHAT };
            if (reason === 'unsupported_language') return { title: 'The voice does not speak this language', hint: IN_CHAT };
            return { title: 'The answer could not be spoken', hint: `${why} ${IN_CHAT}`.trim(), failed: true };
        case 'voice.error': return { title: `${ROLES[String(data?.role)] ?? 'The turn'} failed`, hint: [why, data?.retryable ? 'You can say it again.' : ''].filter(Boolean).join(' '), failed: true };
        default: return undefined;
    }
}
