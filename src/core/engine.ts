import { invoke } from '@tauri-apps/api/core';
import { useEngineStore } from '../store/engine/useEngineStore';
import { SAMPLING_KEYS } from '../api/engine/chat/sampling';
import { useConnectionStore } from '../store/engine/useConnectionStore';
import { client, chatApi } from '../api';
import type { ProcessingEvent } from '../api/engine/chat/chat.types';
import { isTauri } from '../api/client/ipc';
import { toast } from '@cluaiz/ui/feedback';

export interface EngineStatus {
    status: 'offline' | 'booting' | 'online' | 'error';
    latencyMs: number;
    modelLoaded: string | null;
}

/**
 * Checks if we are running inside the Tauri native wrapper (Desktop/Mobile)
 */
export const isNative = isTauri;

/** Shared chat client; transport selection stays in the API client. */
export interface SendChatOptions {
    model?: string;
    session_id?: string;
    project_id?: string;
    /** 'lite' for a private chat: the engine keeps nothing of it on disk (no chat memory) */
    temporary_chat?: 'lite' | 'strict';
    /** 'adaptive' keeps recent turns in the prompt and recalls older turns from the chat index */
    history_mode?: 'recent' | 'adaptive' | 'none';
    messages?: Array<{ role: string; content: string | any[] }>;
    think_mode?: 'auto' | 'on' | 'off' | string;
    reasoning_effort?: 'auto' | 'low' | 'medium' | 'high' | 'max' | string | number;
    temperature?: number;
    top_p?: number;
    top_k?: number;
    min_p?: number;
    repetition_penalty?: number;
    presence_penalty?: number;
    frequency_penalty?: number;
    max_tokens?: number;
    seed?: number;
    /** The chat's own instructions: sent as the first system message, before any other system text */
    system_prompt?: string;
    /** This chat's approval mode (`strict` | `sandboxed` | `full_access`); the Engine keeps it no looser than Settings */
    approval_mode?: string;
    tools?: any[];
    attachments?: Array<{ name: string; size?: number; type?: string; previewUrl?: string; seconds?: number }>;
    parts?: any[];
}

export interface ToolCallPayload {
    id: string;
    name: string;
    category?: string;
    arguments?: string;
    status: 'running' | 'completed' | 'failed';
    latencyMs?: number;
    result?: string;
    logs?: string[];
    iconSvg?: string;
}

export interface EngineContextReport {
    n_ctx: number;
    prompt_tokens: number;
    cache_n: number;
    dropped_messages: number;
    dropped_tokens: number;
    shifted_tokens: number;
    n_tokens: number;
    truncated: boolean;
    stop: 'eos' | 'limit' | 'cancel' | 'error' | string;
}

export interface EngineLoadReport {
    model_id?: string;
    placement?: string;
    placement_label?: string;
    n_ctx?: number;
    n_gpu_layers?: number;
    total_layers?: number;
    gpu_blocks?: number;
    ram_blocks?: number;
    n_cpu_moe?: number;
    offload_kqv?: boolean;
    op_offload?: boolean;
    cache_type?: string;
    vram_planned_gb?: number;
    ram_planned_gb?: number;
    vram_weights_gb?: number;
    ram_weights_gb?: number;
    kv_gpu_gb?: number;
    kv_ram_gb?: number;
    vram_free_gb?: number;
    ram_free_gb?: number;
    vram_buffer_gb?: number;
    disk_stream_gb?: number;
    model_load_ms?: number;
    context_reason?: string;
    planner?: string;
    settings?: {
        n_batch?: number;
        n_ubatch?: number;
        n_threads?: number;
        n_threads_batch?: number;
        flash_attn?: string;
        use_mmap?: boolean;
    };
}

export interface StreamChunk {
    content?: string;
    reasoning?: string;
    contextTelemetry?: any;
    usage?: any;
    processing?: ProcessingEvent;
    engine?: {
        context?: EngineContextReport;
        timings?: any;
        thinking?: any;
        load?: EngineLoadReport | null;
    };
    finishReason?: string;
    error?: {
        message: string;
        type?: string;
    };
    toolCall?: ToolCallPayload;
    toolResult?: {
        id: string;
        name?: string;
        category?: string;
        status: 'completed' | 'failed';
        latency_ms?: number;
        result?: string;
        logs?: string[];
        input_payload?: any;
        output_result?: any;
        iconSvg?: string;
    };
    permissionRequest?: {
        requestId: string;
        toolName: string;
        category?: string;
        parameters?: any;
        status: 'pending' | 'approved' | 'rejected' | 'timeout';
        timeoutSeconds?: number;
    };
}

/** A request that runs, or that waits to go out. */
interface EngineRequest {
    /** The message it writes; a request of another view has none */
    answer?: string;
    controller: AbortController;
    streamId: string | null;
    /** Resolves when the turn that began it is over; only for a request of `begin` */
    over?: Promise<void>;
}

/** A turn ends at once when its request does. Stop waits no longer than this for one that does not. */
const OVER_MS = 1000;

export class cluaizEngine {
    /** The oldest first: a chat can ask again while its answer is still written. */
    private static requests: EngineRequest[] = [];

    /**
     * Initializes the Co-Execution architecture.
     * Boots the owned native Engine or checks the explicitly selected HTTP service.
     */
    static async boot(): Promise<void> {
        useEngineStore.getState().setStatus('booting');
        try {
            if (useConnectionStore.getState().protocol === 'ffi') {
                if (!isNative()) throw new Error('Native Engine connection requires the desktop App.');
                await invoke('boot_cluaiz_engine');
            } else {
                await client.get('/health', { skipAuth: true });
            }
            useEngineStore.getState().setStatus('idle');
        } catch (error) {
            useEngineStore.getState().setStatus('error');
            throw error;
        }
    }

    /** No database/CDQL protocol is implemented by the current Engine. */
    static async executeCDQL(query: string): Promise<never> {
        void query;
        throw new Error('CDQL execution is unsupported. Use the existing storage APIs.');
    }

    private static add(answer?: string): EngineRequest {
        const request: EngineRequest = { answer, controller: new AbortController(), streamId: null };
        this.requests.push(request);
        return request;
    }

    private static forget(request: EngineRequest): void {
        this.requests = this.requests.filter(other => other !== request);
    }

    /**
     * Announces the request of an answer before it goes out, so Stop also ends a message that still waits for the Engine
     * to start. `send` with the same `answer` takes it over; `end` is called in every case.
     */
    static begin(answer: string): { signal: AbortSignal; end: () => void } {
        const request = this.add(answer);
        let over = () => {};
        request.over = new Promise(done => { over = done; });
        return { signal: request.controller.signal, end: () => { this.forget(request); over(); } };
    }

    /** The request of this answer runs or waits to go out. */
    static isAnswering(answer: string): boolean {
        return this.requests.some(request => request.answer === answer);
    }

    /**
     * Sends a chat message to the engine.
     * Uses the configured native IPC or explicit HTTP API transport.
     * What comes back goes to `onChunk`. `answer`: the message it writes, as given to `begin`.
     */
    static async send(
        message: string,
        options?: SendChatOptions,
        onChunk?: (token: string | StreamChunk) => void,
        answer?: string
    ): Promise<void> {
        // Both transports reuse the existing chat payload and SSE parser.

            const payload: any = {
                messages: (options?.messages && options.messages.length > 0)
                    ? options.messages
                    : [{ role: 'user', content: (options?.parts && options.parts.length > 0) ? options.parts : message }],
                stream: true,
                return_progress: true
            };
            if (options?.model) {
                payload.model = options.model;
            }
            if (options?.session_id) {
                payload.session_id = options.session_id;
            }
            if (options?.project_id) {
                payload.project_id = options.project_id;
            }
            if (options?.temporary_chat) {
                payload.temporary_chat = options.temporary_chat;
            }
            if (options?.history_mode) {
                payload.history_mode = options.history_mode;
            }
            if (options?.think_mode) {
                payload.think_mode = options.think_mode;
            }
            if (options?.reasoning_effort !== undefined && options.reasoning_effort !== '') {
                payload.reasoning_effort = options.reasoning_effort;
            }
            for (const key of SAMPLING_KEYS) {
                if (options?.[key] !== undefined) payload[key] = options[key];
            }
            if (options?.approval_mode) payload.approval_mode = options.approval_mode;
            if (options?.system_prompt) {
                const [first, ...rest] = payload.messages;
                payload.messages = first?.role === 'system' && typeof first.content === 'string'
                    ? [{ role: 'system', content: `${options.system_prompt}

${first.content}` }, ...rest]
                    : [{ role: 'system', content: options.system_prompt }, ...payload.messages];
            }
            if (options?.tools && options.tools.length > 0) {
                payload.tools = options.tools;
            }

            const emitChunk = (chunk: string | StreamChunk) => {
                try {
                    onChunk?.(chunk);
                } catch (err) {
                    console.error('[Engine Direct onChunk Error]:', err);
                }
            };

            const request = (answer && this.requests.find(other => other.answer === answer)) || this.add(answer);

            await chatApi.streamCompletion(payload, {
                signal: request.controller.signal,
                onBusyRetry: message => { if (this.requests.includes(request)) toast.info(message); },
                onStreamId: id => { request.streamId = id; },
                onEvent: (parsed: any) => {
                    if (!parsed) return;
                    if (parsed.processing) {
                        emitChunk({ processing: parsed.processing });
                        return;
                    }
                    // 0. Handle engine context report (always sent at stream end)
                    if (parsed.engine) {
                        emitChunk({ engine: parsed.engine });
                    }

                    // 0b. Handle stream error (e.g. exceed_context_size_error)
                    if (parsed.error) {
                        emitChunk({ error: parsed.error });
                        return;
                    }

                    // 0c. Handle finish_reason
                    const finishReason = parsed.choices?.[0]?.finish_reason;
                    if (finishReason) {
                        emitChunk({ finishReason });
                    }

                    if (parsed.usage?.context_telemetry) {
                        emitChunk({ contextTelemetry: parsed.usage.context_telemetry, usage: parsed.usage });
                    }
                    const delta = parsed.choices?.[0]?.delta;
                    if (!delta) return;

                    // 1. Handle tool_calls
                    if (delta.tool_calls && Array.isArray(delta.tool_calls) && delta.tool_calls.length > 0) {
                        for (const tc of delta.tool_calls) {
                            const toolName = tc.function?.name || tc.name || 'tool';
                            const toolCat = (tc.type && tc.type !== 'function')
                                ? tc.type
                                : (tc.category || undefined);

                            emitChunk({
                                toolCall: {
                                    id: tc.id || `call_${toolName}`,
                                    name: toolName,
                                    category: toolCat,
                                    arguments: tc.function?.arguments || '',
                                    status: 'running',
                                    iconSvg: tc.icon_svg || tc.function?.icon_svg || undefined
                                }
                            });
                        }
                        return;
                    }

                    // 1b. Handle permission_request (HITL Stream Pause)
                    const permReq = delta.permission_request;
                    if (permReq) {
                        emitChunk({
                            permissionRequest: {
                                requestId: permReq.request_id,
                                toolName: permReq.tool_name,
                                category: permReq.category,
                                parameters: permReq.parameters,
                                status: 'pending',
                                timeoutSeconds: permReq.timeout_seconds || 120
                            }
                        });
                        return;
                    }

                    // 2. Handle tool_result
                    const toolResult = delta.tool_result || delta.cluaiz_tool_result;
                    if (toolResult) {
                        const resultStr = toolResult.result
                            || (typeof toolResult.output_result === 'object' ? JSON.stringify(toolResult.output_result, null, 2) : toolResult.output_result)
                            || '';
                        let failed = toolResult.status === 'denied' || toolResult.status === 'failed';
                        if ((toolResult.name === 'code-interpreter' || toolResult.name === 'project-code') && !failed) {
                            // The transport can complete even when the program failed.
                            try {
                                const run = typeof resultStr === 'string' ? JSON.parse(resultStr) : resultStr;
                                failed = run?.cancelled === true || (typeof run?.exit_code === 'number' && run.exit_code !== 0);
                            } catch { /* Older tools can return plain text. */ }
                        }
                        emitChunk({
                            toolResult: {
                                id: toolResult.id,
                                name: toolResult.name,
                                category: toolResult.category,
                                status: failed ? 'failed' : 'completed',
                                latency_ms: toolResult.latency_ms,
                                result: resultStr,
                                logs: toolResult.logs,
                                input_payload: toolResult.input_payload,
                                output_result: toolResult.output_result,
                                iconSvg: toolResult.icon_svg || undefined
                            }
                        });
                        return;
                    }

                    const reasoningPiece = delta.reasoning_content || delta.reasoning || delta.thought || '';
                    const contentPiece = delta.content || delta.text || parsed.choices?.[0]?.text || '';

                    if (reasoningPiece) {
                        emitChunk({ reasoning: reasoningPiece });
                    }
                    if (contentPiece) {
                        emitChunk({ content: contentPiece });
                    }
                },
                onDone: () => {
                    this.forget(request);
                    emitChunk('[DONE]');
                },
                onError: (error) => {
                    this.forget(request);
                    emitChunk({ error: { message: error.message, type: error.statusText } });
                }
            }).finally(() => this.forget(request));
    }

    /**
     * Ends every request at once, or only that of one `answer`, and tells the Engine. Resolves when their turns are
     * over too, so a chat can be deleted right after it.
     */
    static async stop(answer?: string): Promise<void> {
        const ending = this.requests.filter(request => answer === undefined || request.answer === answer);
        this.requests = this.requests.filter(request => !ending.includes(request));
        for (const { controller } of ending) controller.abort();
        await Promise.all(ending.map(async ({ streamId, over }) => {
            const ended = over && Promise.race([over, new Promise(done => setTimeout(done, OVER_MS))]);
            if (streamId) {
                try {
                    await chatApi.cancelStream({ stream_id: streamId });
                } catch (err) {
                    console.warn('[cluaizEngine] cancelStream request returned:', err);
                }
            }
            await ended;
        }));
    }

    /**
     * Immediately bypasses the chain-of-thought thinking phase and jumps to final answer: that of one `answer`, or the newest.
     */
    static async skipThinking(answer?: string): Promise<void> {
        const streamId = this.requests.filter(request => answer === undefined || request.answer === answer).pop()?.streamId;
        if (streamId) {
            try {
                await chatApi.skipReasoning({ stream_id: streamId });
            } catch (err) {
                console.warn('[cluaizEngine] skipReasoning request returned:', err);
            }
        }
    }

    /**
     * Fetches chat history from the engine.
     */
    static async fetchHistory(): Promise<any[]> {
        const { ChatStorageManager } = await import('../services/storage/ChatStorageManager');
        return (await new ChatStorageManager().loadSessionsIndex())?.sessions || [];
    }

    /**
     * Deletes a chat session through its existing storage owner.
     */
    static async deleteSession(_sessionId: string): Promise<void> {
        const { ChatStorageManager } = await import('../services/storage/ChatStorageManager');
        await new ChatStorageManager().deleteSession(_sessionId);
    }
}
