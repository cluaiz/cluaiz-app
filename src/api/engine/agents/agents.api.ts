import { callCep } from '../../client/cep';
import type { SessionHeader } from '../chat/chatHistory.api';

/** An agent inside one chat (`agents.get`). `session_id` is its own conversation, `<chat>/agents/<name>` */
export interface HelperAgent {
    name: string;
    description?: string;
    /** `job`: made by the Engine for one background task */
    role?: string | null;
    /** Empty: the model of the message that asks it */
    model?: string | null;
    /** `all` (also when it is not set), `none`, or the ids of the tools it may use */
    tools?: 'all' | 'none' | string[] | null;
    instructions: string;
    session_id: string;
}
export type HelperChange = Partial<Pick<HelperAgent, 'description' | 'tools' | 'instructions'>>;

export const helperAgentsApi = {
    /** The agents of every chat and the chats themselves, in one call: an agent's conversation is a session of kind `agent`.
     * An Engine from before the `kind` filter refuses the request; it sends every session then, and the caller sorts them */
    sessions: (signal?: AbortSignal) => {
        const read = (kind?: string[]) => callCep<{ sessions: SessionHeader[]; total: number }>('sessions.list', { kind, limit: 5000 }, { signal });
        return read(['agent', 'chat']).catch(reason => { if ((reason as { code?: unknown })?.code === -32602) return read(); throw reason; });
    },
    /** The agents directly in one chat */
    list: (session_id: string) => callCep<{ agents: HelperAgent[] }>('agents.list', { session_id }),
    /** `name`: `reviewer`, or `reviewer/reader` for an agent inside another */
    get: (session_id: string, name: string, signal?: AbortSignal) => callCep<HelperAgent>('agents.get', { session_id, name }, { signal }),
    /** Makes the agent, or changes the fields sent */
    set: (session_id: string, name: string, change: HelperChange) => callCep<HelperAgent>('agents.set', { session_id, name, ...change }),
    /** Deletes the agent, its conversation and the agents inside it */
    remove: (session_id: string, name: string) => callCep<{ deleted: string }>('agents.delete', { session_id, name }),
};
