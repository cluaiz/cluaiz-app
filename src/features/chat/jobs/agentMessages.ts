import type { ChatWindowMessage } from '@cluaiz/ui/chat';
import type { ChatMessage } from '../../../store/chat/types';
import { toWindowMessage } from '../utils/toWindowMessage';

/** The message the Engine adds to an agent's conversation while it works. */
interface RunningMessage extends ChatMessage {
    running?: boolean;
    steps?: { tool: string; text?: string; status?: string }[];
}

const STEP: Record<string, 'running' | 'completed' | 'failed'> = { completed: 'completed', done: 'completed', failed: 'failed' };

/** An agent's conversation for the chat view; the steps of the running answer are drawn as tool calls. */
export const agentMessages = (messages: ChatMessage[]): ChatWindowMessage[] => messages.map((message: RunningMessage, index) => {
    const steps = message.steps?.map((step, k) => ({ id: `${message.id}-${k}`, name: step.tool, result: step.text, status: STEP[step.status ?? ''] ?? 'running' as const }));
    return toWindowMessage(steps ? { ...message, toolCalls: steps } : message, index, { streaming: Boolean(message.running) });
});
