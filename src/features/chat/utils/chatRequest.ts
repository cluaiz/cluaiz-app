import type { ChatMessage, ChatModelLoadState } from '../../../store/chat/types';
import type { ProcessingEvent } from '../../../api/engine/chat/chat.types';
import type { EngineLoadReport, SendChatOptions } from '../../../core/engine';
import { SAMPLING_KEYS, type ChatControls } from '../../../store/chat/useChatControlsStore';

/** One owner for the composer settings used by Send and an explicit text preview. */
export function chatComposerOptions(model: string | null | undefined, thinkMode: string, effort: string | number, skills: string[],
    controls: ChatControls = {}): SendChatOptions {
    const tools = skills.filter(name => !['Think Deep', 'Think Lite', 'Long Answer', 'Short Answer'].includes(name))
        .map(name => ({ name, id: name }));
    return { model: model || undefined, think_mode: thinkMode, reasoning_effort: effort,
        tools: tools.length ? tools : undefined, ...chatControlOptions(controls) };
}

/** The chat panel's settings as request fields: only the ones the user set, so the rest keep the Engine's defaults */
export function chatControlOptions(controls: ChatControls): Pick<SendChatOptions, 'system_prompt' | 'approval_mode' | typeof SAMPLING_KEYS[number]> {
    const options: Pick<SendChatOptions, 'system_prompt' | 'approval_mode' | typeof SAMPLING_KEYS[number]> = {};
    for (const key of SAMPLING_KEYS) if (Number.isFinite(controls[key])) options[key] = controls[key];
    if (controls.systemPrompt?.trim()) options.system_prompt = controls.systemPrompt.trim();
    if (controls.approvalMode) options.approval_mode = controls.approvalMode;
    return options;
}

export type PrivateChatMode = 'personalized' | 'unpersonalized';

/** Saved chats use adaptive recall; private chats use 'lite' (personalized) or 'strict' (unpersonalized). */
export function chatHistoryOptions(
    options: SendChatOptions | undefined,
    privateChat: boolean,
    privateMode: PrivateChatMode = 'personalized',
) {
    if (!privateChat) {
        return { temporary_chat: undefined, history_mode: options?.history_mode ?? 'adaptive' as const };
    }
    if (privateMode === 'unpersonalized') {
        return { temporary_chat: 'strict' as const, history_mode: undefined };
    }
    return { temporary_chat: 'lite' as const, history_mode: options?.history_mode };
}

/** Options controlling how saved error turns are filtered from outgoing chat context. */
export interface ChatContextOptions {
    /** Main chat preserves plain-text user prompts even when an older build saved `finishReason: 'error'` on them. */
    preservePlainUserErrors?: boolean;
    /** The model that answers now takes no sound (`modelSound.ts`): every message but this one goes without its sound. */
    withoutSound?: { except?: string };
}

type Part = NonNullable<ChatMessage['parts']>[number];
const isSound = (part: Part) => part.type === 'audio_url' || part.type === 'input_audio';

/** The message carries sound to the model: as a part, or inside a video. */
export const hasSound = (message: Pick<ChatMessage, 'parts'>) =>
    Boolean(message.parts?.some(part => isSound(part) || (part.type === 'video_url' && part.video_url.include_audio)));

/**
 * The message without its sound. Its texts stay as they are and nothing is added: the Engine compares role and text of
 * each logged message by position, so it still knows this one. One that was only sound stays as an empty text there.
 */
function silenced(message: ChatMessage): ChatMessage {
    if (!hasSound(message)) return message;
    const parts = message.parts!.filter(part => !isSound(part))
        .map(part => part.type === 'video_url' ? { ...part, video_url: { ...part.video_url, include_audio: false } } : part);
    return { ...message, parts: parts.length ? parts : undefined };
}

/** Return true when a turn carries binary/file/media parts that must not be implicitly retried after failure. */
export function hasNonTextPayload(message: Pick<ChatMessage, 'attachments' | 'parts'>) {
    return Boolean(message.attachments?.length || message.parts?.some(part => part.type !== 'text'));
}

/**
 * A failed user turn without its media: its text parts (or its plain text) only. The Engine logs
 * messages by position and compares their text, so keeping the text keeps every later message at
 * its logged position; the media is never sent again implicitly. A turn with no text at all is
 * dropped (null), because an empty user message can be refused by a provider.
 */
function withoutMedia(message: ChatMessage): ChatMessage | null {
    if (message.parts?.length) {
        const parts = message.parts.filter(part => part.type === 'text');
        return parts.length ? { ...message, parts, attachments: undefined } : null;
    }
    return message.text.trim() ? { ...message, attachments: undefined } : null;
}

/** Keep safe plain-text prompts across provider failures, while never retrying failed attachments or failed answers implicitly. */
export function selectChatContext(all: ChatMessage[], contextOptions?: ChatContextOptions): ChatMessage[] {
    // The card of an agent at work stands in no log. (`isStartRow` of temporaryRow.ts: this file loads without the store)
    const messages = all.filter(message => !message.id?.startsWith('job-start:'));
    const keepText = Boolean(contextOptions?.preservePlainUserErrors);
    // The turn after each message (a prompt, or an answer with content), found in one pass from the end
    const nextTurns: Array<ChatMessage | undefined> = new Array(messages.length);
    for (let i = messages.length - 2; i >= 0; i--) {
        const next = messages[i + 1];
        nextTurns[i] = next.sender === 'user' || next.sender === 'job' || (next.sender === 'assistant' && Boolean(next.text || next.thinking)) ? next : nextTurns[i + 1];
    }
    const sent = messages.flatMap((message, index): ChatMessage[] => {
        // Compaction cards are sent as their summary (buildChatHistory), never as a message
        if (message.compaction) return [];
        // Main chat keeps a failed user turn's text at its position and drops only its media
        const failedMedia = (): ChatMessage[] => {
            const text = keepText && message.sender === 'user' ? withoutMedia(message) : null;
            return text ? [text] : [];
        };
        if (message.finishReason === 'error') {
            if (message.sender !== 'user' || !keepText) return [];
            if (hasNonTextPayload(message)) return failedMedia();
        }
        if (message.sender === 'assistant') return message.text || message.thinking ? [message] : [];
        // Older clients saved transport errors as system messages, not model instructions.
        if (message.sender === 'system') return message.text.startsWith('[System Error]') ? [] : [message];
        // An agent's result stands where a question stands. When nobody said anything about it the Engine logged an empty
        // answer behind it, which the App does not show; without it every later message would be one position off
        if (message.sender === 'job') {
            const next = messages[index + 1];
            return next?.sender === 'assistant' && next.finishReason !== 'error' && Boolean(next.text || next.thinking) ? [message]
                : [message, { id: `${message.id}:answer`, sender: 'assistant', text: '', date: message.date, time: message.time }];
        }
        // Older clients saved neither an error nor a completed answer for failed turns,
        // or left non-text attachment turns adjacent to an assistant failure.
        if (index < messages.length - 1) {
            const nextTurn = nextTurns[index];
            if (nextTurn?.sender === 'user' || nextTurn?.sender === 'job') return [];
            if (nextTurn?.finishReason === 'error' && hasNonTextPayload(message)) return failedMedia();
        }
        return [message];
    });
    const silence = contextOptions?.withoutSound;
    return silence ? sent.map(message => message.id === silence.except ? message : silenced(message)) : sent;
}

/**
 * The ids a compaction card stands for: its `covers` ids and, for an earlier finished card it names, what that one
 * covered; the card itself too. A card saved before `covers` stands for every message above it.
 */
export function compactionCovers(messages: ChatMessage[], card: ChatMessage): Set<string> {
    const byId = new Map(messages.map(message => [message.id, message]));
    const covered = new Set<string>();
    const walk = (current: ChatMessage) => {
        if (covered.has(current.id)) return;
        covered.add(current.id);
        const ids = current.compaction?.covers;
        if (!ids) {
            for (const message of messages) { if (message === current) break; covered.add(message.id); }
            return;
        }
        for (const id of ids) {
            const earlier = byId.get(id);
            if (earlier?.compaction?.status === 'done') walk(earlier); else covered.add(id);
        }
    };
    walk(card);
    return covered;
}

/** The newest finished compaction card (with `finished` false: the newest card of any status), or undefined */
export function lastCompaction(messages: ChatMessage[], finished = true): ChatMessage | undefined {
    for (let i = messages.length - 1; i >= 0; i--) {
        const status = messages[i].compaction?.status;
        if (status && (!finished || status === 'done')) return messages[i];
    }
    return undefined;
}

/** The newest finished card and the messages a request sends with it: every message the card does not cover (by id,
 *  so a message sent while the summary was written is sent too, wherever the card was saved), as `selectChatContext` keeps them.
 *  It chooses from the whole chat first: without the covered turns after it, an old unanswered prompt would look like the newest one */
function sentWith(messages: ChatMessage[], contextOptions?: ChatContextOptions) {
    const card = lastCompaction(messages);
    const covered = card ? compactionCovers(messages, card) : new Set<string>();
    return { card, sent: selectChatContext(messages, contextOptions).filter(message => !covered.has(message.id)) };
}

/** The ids `buildChatHistory(messages)` is written from: the newest finished card (standing for what it covers) and
 *  each message it sends. A compaction card names exactly these, so a message left out of a request (a failed prompt)
 *  is not covered and is sent again where a request keeps it. */
export function historyIds(messages: ChatMessage[]): string[] {
    const { card, sent } = sentWith(messages);
    return [...(card ? [card.id] : []), ...sent.map(message => message.id)];
}

export function buildChatHistory(messages: ChatMessage[], contextOptions?: ChatContextOptions) {
    // After a finished compaction its summary is sent, then every message it does not cover
    const { card, sent } = sentWith(messages, contextOptions);
    const summary = card ? [
        { role: 'user' as const, content: `Summary of our conversation so far (it replaces the earlier messages):\n${card.compaction!.summary}` },
        { role: 'assistant' as const, content: 'Understood. I will continue from this summary.' },
    ] : [];
    return [...summary, ...sent.map(message => {
        let content = message.parts?.length ? message.parts : message.text;
        if (message.sender === 'user' && message.replyTo?.text && typeof content === 'string') {
            content = `[In reply to: "${message.replyTo.text}"]\n\n${content}`;
        }
        // The Engine wrote an agent's result into the log as a user message
        return { role: message.sender === 'job' ? 'user' as const : message.sender, content };
    })];
}

/** The Context Diagnostics dry-run request: this chat's history, the optional next message and the composer's settings, with the saved-chat policy. */
export function contextPreviewRequest(messages: ChatMessage[], nextMessage: string, options?: SendChatOptions, modelId?: string,
    contextOptions?: Pick<ChatContextOptions, 'withoutSound'>) {
    const prompt = nextMessage.trim();
    return {
        ...(modelId ? { model: modelId } : {}),
        ...options,
        ...chatHistoryOptions(options, false),
        messages: [...buildChatHistory(messages, { preservePlainUserErrors: true, ...contextOptions }), ...(prompt ? [{ role: 'user' as const, content: prompt }] : [])],
    };
}

const STAGES: Record<ProcessingEvent['stage'], string> = {
    queued: 'Waiting for engine', model_loading: 'Loading model', reading: 'Reading attachment',
    decoding: 'Preparing attachment', projector_loading: 'Loading media encoder',
    encoding: 'Encoding attachment', prefill: 'Processing prompt', generation: 'Generating answer',
    request: 'Finishing request'
};

export function processingLabel(event: ProcessingEvent, messages: ChatMessage[]): string {
    if (event.stage === 'model_loading' && event.message) {
        return event.message;
    }
    const target = event.attachment;
    const message = target ? messages[target.message_index] : undefined;
    const part = target ? message?.parts?.[target.part_index] : undefined;
    const attachmentIndex = target ? message?.parts?.slice(0, target.part_index)
        .filter(item => item.type !== 'text').length ?? 0 : 0;
    const name = part?.file_url?.name || message?.attachments?.[attachmentIndex]?.name;
    const earlier = target && message && messages.slice(target.message_index + 1)
        .some(item => item.sender === 'user');
    const work = event.work ? ` (${event.work.completed}/${event.work.total} ${event.work.unit})` : '';
    const frame = target?.frame_index !== undefined ? ` · frame ${target.frame_index + 1}` : '';
    return `${STAGES[event.stage]}${earlier ? ' · earlier attachment' : ''}${name ? ` · ${name}` : ''}${frame}${work}`;
}

/**
 * Updates inline chat model-load state for `model_loading` processing events.
 * Generic `model_loading` stage boundaries (`!p.load`) when the model is already
 * resident in memory are ignored so subsequent chat turns never display a load card.
 */
export function reduceChatModelLoading(
    current: ChatModelLoadState | undefined,
    p: Pick<ProcessingEvent, 'stage' | 'state' | 'load' | 'work' | 'message'>,
    currentModelName?: string,
): ChatModelLoadState | undefined {
    if (!p.load || p.load.kind === 'unloaded') {
        if (!current || current.steps.length === 0) {
            return undefined;
        }
        if (p.state === 'completed' || p.state === 'failed') {
            return {
                ...current,
                status: p.state === 'failed' ? 'failed' : 'loaded',
                percent: undefined,
            };
        }
        return current;
    }
    const prev: ChatModelLoadState = current ?? { status: 'loading', steps: [] };
    const nextSteps = [...prev.steps];
    if (p.load.step === 'weights') {
        const idx = nextSteps.findIndex(s => s.step === 'weights' && s.attempt === p.load?.attempt);
        if (idx >= 0) nextSteps[idx] = p.load;
        else nextSteps.push(p.load);
    } else {
        nextSteps.push(p.load);
    }
    const nextPercent = p.work?.unit === 'percent'
        ? p.work.completed
        : p.load.percent ?? (p.load.step && p.load.step !== 'weights' ? undefined : prev.percent);
    const nextStatus = (p.state === 'failed' || p.load.kind === 'failed' || p.load.kind === 'refused')
        ? 'failed'
        : (p.state === 'completed' || p.load.kind === 'loaded')
            ? 'loaded'
            : 'loading';
    return {
        ...prev,
        status: nextStatus,
        model: p.load.model || prev.model || currentModelName,
        percent: nextStatus === 'loaded' ? undefined : nextPercent,
        currentMessage: p.message ?? p.load.message ?? prev.currentMessage,
        loadMs: p.load.kind === 'loaded' && p.load.ms !== undefined ? p.load.ms : prev.loadMs,
        steps: nextSteps,
    };
}

/** Attaches the final EngineLoadReport only when this turn actually loaded a model (`steps.length > 0`). */
export function finalizeChatModelLoad(
    current: ChatModelLoadState | undefined,
    plan: EngineLoadReport | undefined,
    currentModelName?: string,
): ChatModelLoadState | undefined {
    if (!current || current.steps.length === 0) return undefined;
    if (!plan) return current;
    return {
        ...current,
        status: 'loaded',
        model: plan.model_id ?? current.model ?? currentModelName,
        loadMs: current.loadMs ?? plan.model_load_ms,
        percent: undefined,
        plan,
    };
}
