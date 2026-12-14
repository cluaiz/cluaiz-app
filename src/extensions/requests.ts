import { parseConversation } from './conversation';
import { chatApi } from '../api/engine/chat/chat.api';
import { errorMessage } from '../api/client/errors';
import type { ChatCompletionRequest } from '../api/engine/chat/chat.types';
import type { ExtensionTextRequest, ExtensionStreamListener } from './sdk';
import type { RequestOptions } from '../api/client/types';

/** One payload policy shared by stateless generation and App-owned chat sessions. */
export function extensionTextPayload(request: ExtensionTextRequest): ChatCompletionRequest {
    if (!request || typeof request.model !== 'string' || !request.model.trim()
        || typeof request.input !== 'string' || !request.input.trim()
        || (request.maxTokens !== undefined && (!Number.isSafeInteger(request.maxTokens) || request.maxTokens <= 0))) {
        throw new Error('Select a model and supply text with a valid output token limit.');
    }
    const { history = [], images = [], systemPrompt, ...controls } = request.conversation ? parseConversation(request.conversation) : {};
    const messages: ChatCompletionRequest['messages'] = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    const userContent = (text: string, urls: string[] = []): ChatCompletionRequest['messages'][number]['content'] =>
        urls.length ? [{ type: 'text', text }, ...urls.map(url => ({ type: 'image_url' as const, image_url: { url } }))] : text;
    for (const row of history) messages.push({ role: row.role, content: userContent(row.content, row.images) });
    messages.push({ role: 'user', content: userContent(request.input, images) });
    return { ...controls, model: request.model, messages,
        max_tokens: request.maxTokens, temporary_chat: 'strict', tools: [], tool_choice: 'none' };
}

export async function streamExtensionChat(payload: ChatCompletionRequest, onEvent: ExtensionStreamListener, signal: AbortSignal, options?: RequestOptions) {
    await chatApi.streamCompletion(payload, {
        authToken: options?.authToken,
        signal,
        onToken: text => onEvent({ type: 'text', text }),
        onReasoning: text => onEvent({ type: 'reasoning', text }),
        onEvent: event => {
            const error = (event as { error?: unknown } | null)?.error;
            if (error !== undefined && error !== null) throw new Error(errorMessage(error));
        },
    });
}
