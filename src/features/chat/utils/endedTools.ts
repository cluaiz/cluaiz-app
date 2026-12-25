import type { ChatMessage } from '../../../store/chat/types';

type ToolCalls = NonNullable<ChatMessage['toolCalls']>;

/** The tool calls of an answer that is over: one without a result never gets one, so it does not stay "Running...". */
export const endedTools = (calls: ToolCalls): ToolCalls =>
    calls.map(call => call.status === 'running' ? { ...call, status: 'failed', result: call.result ?? 'It ended before a result came.' } : call);
